import en from './locales/en.json'
import { storedString, persistString } from '@/lib/storage'
import zh from './locales/zh.json'

type ResourceApplier = (language: 'en' | 'zh', bundle: Record<string, unknown>) => void

const OVERRIDES_STORAGE_KEY = 'hermes.i18n.userOverrides'

export type UserOverrides = Record<string, Record<string, unknown>>

const EMPTY_OVERRIDES: UserOverrides = {}

let runtimeApplier: ResourceApplier | null = null

/**
 * Wire up the runtime applier once i18next is initialised. Called from
 * `./config.ts` after `i18n.init` resolves. This breaks the otherwise
 * circular import between `user-overrides` and `config`.
 */
export function registerResourceApplier(applier: ResourceApplier): void {
  runtimeApplier = applier
}

function getEmptyOverrides(): UserOverrides {
  return { en: {}, zh: {} }
}

function loadOverrides(): UserOverrides {
  const raw = storedString(OVERRIDES_STORAGE_KEY)

  if (!raw) {
    return getEmptyOverrides()
  }

  try {
    const parsed = JSON.parse(raw) as unknown

    if (!parsed || typeof parsed !== 'object') {
      return getEmptyOverrides()
    }

    const base = getEmptyOverrides()
    const record = parsed as UserOverrides

    for (const lng of Object.keys(base) as Array<keyof UserOverrides>) {
      const value = record[lng]

      if (value && typeof value === 'object') {
        base[lng] = value
      } else {
        base[lng] = {}
      }
    }

    return base
  } catch {
    return getEmptyOverrides()
  }
}

function saveOverrides(overrides: UserOverrides) {
  persistString(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides))
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function deepMerge(base: Record<string, unknown>, overrides: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base }

  for (const key of Object.keys(overrides)) {
    const overrideValue = overrides[key]
    const baseValue = result[key]

    if (isPlainObject(overrideValue) && isPlainObject(baseValue)) {
      result[key] = deepMerge(baseValue, overrideValue)
    } else {
      result[key] = overrideValue
    }
  }

  return result
}

export function getMergedResources(): { en: { translation: Record<string, unknown> }; zh: { translation: Record<string, unknown> } } {
  const overrides = loadOverrides()

  return {
    en: { translation: deepMerge(en as unknown as Record<string, unknown>, overrides.en ?? EMPTY_OVERRIDES) },
    zh: { translation: deepMerge(zh as unknown as Record<string, unknown>, overrides.zh ?? EMPTY_OVERRIDES) }
  }
}

function applyOverridesAtRuntime(): void {
  if (!runtimeApplier) {
    return
  }

  const merged = getMergedResources()

  for (const lng of ['en', 'zh'] as const) {
    runtimeApplier(lng, merged[lng].translation)
  }
}

export function setUserOverride(language: 'en' | 'zh', dottedKey: string, value: string): void {
  if (!language || !dottedKey) {
    return
  }

  const overrides = loadOverrides()
  const tree: Record<string, unknown> = { ...(overrides[language] ?? {}) }
  const segments = dottedKey.split('.').filter(Boolean)
  let cursor: Record<string, unknown> = tree

  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i]
    const next = cursor[segment]

    if (!isPlainObject(next)) {
      cursor[segment] = {}
    }

    cursor = cursor[segment] as Record<string, unknown>
  }

  cursor[segments[segments.length - 1]] = value
  overrides[language] = tree
  saveOverrides(overrides)
  applyOverridesAtRuntime()
}

export function removeUserOverride(language: 'en' | 'zh', dottedKey: string): void {
  const overrides = loadOverrides()
  const tree = { ...(overrides[language] ?? {}) }
  const segments = dottedKey.split('.').filter(Boolean)
  let cursor: Record<string, unknown> = tree

  for (let i = 0; i < segments.length - 1; i += 1) {
    const next = cursor[segments[i]]

    if (!isPlainObject(next)) {
      return
    }

    cursor = next
  }

  delete cursor[segments[segments.length - 1]]
  overrides[language] = tree
  saveOverrides(overrides)
  applyOverridesAtRuntime()
}

export function clearUserOverrides(language?: 'en' | 'zh'): void {
  if (!language) {
    saveOverrides(getEmptyOverrides())
    applyOverridesAtRuntime()
    return
  }

  const overrides = loadOverrides()
  overrides[language] = {}
  saveOverrides(overrides)
  applyOverridesAtRuntime()
}

export function getUserOverrides(language: 'en' | 'zh'): Record<string, unknown> {
  return loadOverrides()[language] ?? {}
}

// ---------------------------------------------------------------------------
// Update-safety: snapshot/validate around Hermes self-updates
// ---------------------------------------------------------------------------

const SNAPSHOT_KEY = 'hermes.i18n.userOverrides.snapshot'
const STALE_KEYS_KEY = 'hermes.i18n.userOverrides.stale'
const LAST_SNAPSHOT_VERSION_KEY = 'hermes.i18n.userOverrides.snapshotVersion'

/**
 * Persistent marker we rotate on every release. The bundled locale files are
 * replaced during a self-update, so we use this to detect "this is a fresh
 * bundle" vs. "this is the same bundle I previously snapshotted against".
 * Bump `BUNDLE_VERSION` whenever you intentionally change a key path the user
 * is likely to have customized.
 */
const BUNDLE_VERSION = '2026-06-05'

export interface TranslationHealthReport {
  /** Override keys that survived the update (still resolve to a real key in
   *  the freshly bundled translations). */
  preserved: string[]
  /** Override keys whose path no longer resolves in the new bundle. We
   *  preserve them anyway so the user can map them onto the new structure. */
  stale: string[]
}

/**
 * Capture the current overrides + bundled bundle-version into a single slot
 * tagged with the current version. Call this immediately before kicking off
 * the Hermes self-update.
 *
 * The "snapshot" is the same data as the live overrides (we only have one
 * copy), but the side effect is the version marker — which lets us detect
 * "I survived an update" vs. "I'm running the same build as before".
 */
export function snapshotOverridesForUpdate(): void {
  persistString(SNAPSHOT_KEY, storedString(OVERRIDES_STORAGE_KEY) ?? '')
  persistString(LAST_SNAPSHOT_VERSION_KEY, BUNDLE_VERSION)
}

/**
 * Run on app startup. Returns `null` if this is a normal launch (not a
 * post-update launch), otherwise returns a report describing which of the
 * user's override keys still map to a real translation key in the freshly
 * bundled translations and which have become stale.
 */
export function restoreAndValidateAfterUpdate(): TranslationHealthReport | null {
  const lastSnapshotVersion = storedString(LAST_SNAPSHOT_VERSION_KEY)

  if (!lastSnapshotVersion) {
    // First run, or storage was cleared. Nothing to validate.
    return null
  }

  if (lastSnapshotVersion === BUNDLE_VERSION) {
    // Same build. Overrides are already current — no validation needed.
    return null
  }

  // Different bundle: compute the report. Note: the SNAPSHOT_KEY slot is
  // intentionally *not* restored here — what we wrote to OVERRIDES_STORAGE_KEY
  // is the live, post-update data the user is now editing, and localStorage
  // in Electron's userData survives a self-update.
  const overrides = loadOverrides()
  const staleAcrossLanguages: string[] = []
  const preservedAcrossLanguages: string[] = []
  const fresh: UserOverrides = { en: {}, zh: {} }

  for (const lng of ['en', 'zh'] as const) {
    const tree = overrides[lng] ?? {}

    for (const { key, value } of flatten(tree)) {
      if (resolveKey(lng, key) !== undefined) {
        preservedAcrossLanguages.push(`${lng}:${key}`)
        setNested(fresh[lng], key, value)
      } else {
        staleAcrossLanguages.push(`${lng}:${key}`)
      }
    }
  }

  // Stash stale keys separately so the user (or a future settings UI) can
  // re-map them after inspecting the new bundle. We deliberately keep the
  // stale record across launches until the user resolves it.
  persistString(STALE_KEYS_KEY, JSON.stringify(staleAcrossLanguages))

  // Persist the pruned (preserved-only) overrides as the new live state.
  persistString(OVERRIDES_STORAGE_KEY, JSON.stringify(fresh))
  persistString(LAST_SNAPSHOT_VERSION_KEY, BUNDLE_VERSION)
  applyOverridesAtRuntime()

  return { preserved: preservedAcrossLanguages, stale: staleAcrossLanguages }
}

/** Returns the previously-recovered stale key paths (or `[]` if none). */
export function getStaleOverrideKeys(): string[] {
  const raw = storedString(STALE_KEYS_KEY)

  if (!raw) {
    return []
  }

  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** Clears the stale-key ledger once the user has reviewed them. */
export function clearStaleOverrideKeys(): void {
  persistString(STALE_KEYS_KEY, '[]')
}

/** Returns the user's overrides for a language as a flat list of
 *  `[dottedKey, value]` pairs. Useful for the settings panel. */
export function listUserOverrides(language: 'en' | 'zh'): Array<{ key: string; value: string }> {
  const tree = loadOverrides()[language] ?? {}
  return Array.from(flatten(tree))
}

/** Re-keys an existing override from `oldKey` to `newKey` within a language.
 *  Returns `true` if the old key existed and was moved. */
export function remapUserOverride(language: 'en' | 'zh', oldKey: string, newKey: string): boolean {
  const overrides = loadOverrides()
  const tree = { ...(overrides[language] ?? {}) }
  const current = readNested(tree, oldKey)

  if (typeof current !== 'string') {
    return false
  }

  // Remove the old key path
  deleteNested(tree, oldKey)
  // Plant the value under the new key path
  setNested(tree, newKey, current)
  overrides[language] = tree
  persistString(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides))
  applyOverridesAtRuntime()
  return true
}

/** Bulk export of all overrides for backup / sharing. */
export function exportUserOverrides(): UserOverrides {
  return loadOverrides()
}

/** Bulk import — replaces the entire override store. Returns the number of
 *  keys imported across both languages. Skips malformed entries. */
export function importUserOverrides(payload: unknown): number {
  if (!payload || typeof payload !== 'object') {
    return 0
  }

  const base = getEmptyOverrides()
  const record = payload as UserOverrides
  let count = 0

  for (const lng of Object.keys(base) as Array<keyof UserOverrides>) {
    const value = record[lng]

    if (value && typeof value === 'object') {
      base[lng] = value
      count += Array.from(flatten(value)).length
    }
  }

  persistString(OVERRIDES_STORAGE_KEY, JSON.stringify(base))
  applyOverridesAtRuntime()
  return count
}

// ---------------------------------------------------------------------------
// Internal helpers used by restoreAndValidateAfterUpdate
// ---------------------------------------------------------------------------

function* flatten(
  tree: Record<string, unknown>,
  prefix = ''
): Generator<{ key: string; value: string }> {
  for (const [segment, value] of Object.entries(tree)) {
    const next = prefix ? `${prefix}.${segment}` : segment

    if (isPlainObject(value)) {
      yield* flatten(value, next)
    } else if (typeof value === 'string') {
      yield { key: next, value }
    }
  }
}

function setNested(tree: Record<string, unknown>, dottedKey: string, value: string): void {
  const segments = dottedKey.split('.').filter(Boolean)
  let cursor: Record<string, unknown> = tree

  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i]
    const next = cursor[segment]

    if (!isPlainObject(next)) {
      cursor[segment] = {}
    }

    cursor = cursor[segment] as Record<string, unknown>
  }

  cursor[segments[segments.length - 1]] = value
}

function readNested(tree: Record<string, unknown>, dottedKey: string): unknown {
  const segments = dottedKey.split('.').filter(Boolean)
  let cursor: unknown = tree

  for (const segment of segments) {
    if (!isPlainObject(cursor)) {
      return undefined
    }

    cursor = (cursor as Record<string, unknown>)[segment]
  }

  return cursor
}

function deleteNested(tree: Record<string, unknown>, dottedKey: string): void {
  const segments = dottedKey.split('.').filter(Boolean)

  if (segments.length === 0) {
    return
  }

  // Walk down to the leaf, recording every (parent, key, value) we visit.
  // The trailing `value` lets us decide at the end whether each ancestor
  // is worth keeping once its child is gone.
  const path: Array<{ parent: Record<string, unknown>; key: string; value: unknown }> = []
  let cursor: unknown = tree

  for (const segment of segments) {
    if (!isPlainObject(cursor)) {
      return
    }
    const value = (cursor as Record<string, unknown>)[segment]
    path.push({ parent: cursor, key: segment, value })
    cursor = value
  }

  // Step 1: clear the leaf itself. (delete lets the key vanish rather than
  // leaving a `key: undefined` hole that JSON.stringify would still emit.)
  const leaf = path[path.length - 1]
  delete leaf.parent[leaf.key]

  // Step 2: walk back up. If the parent still has other keys, we stop
  // pruning — anything higher up is still in use. Otherwise we delete the
  // parent's slot in its own grandparent, and continue climbing.
  for (let i = path.length - 2; i >= 0; i -= 1) {
    const { parent, key, value } = path[i]

    if (!isPlainObject(value) || Object.keys(value as Record<string, unknown>).length > 0) {
      break
    }

    delete parent[key]
  }
}

function resolveKey(language: 'en' | 'zh', dottedKey: string): unknown {
  const tree = language === 'zh' ? zh : en
  const segments = dottedKey.split('.').filter(Boolean)
  let cursor: unknown = tree

  for (const segment of segments) {
    if (!isPlainObject(cursor)) {
      return undefined
    }

    cursor = (cursor as Record<string, unknown>)[segment]
  }

  return cursor
}
