import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/storage', () => ({
  storedString: vi.fn(),
  persistString: vi.fn()
}))

import { persistString, storedString } from '@/lib/storage'
import {
  clearStaleOverrideKeys,
  clearUserOverrides,
  exportUserOverrides,
  getStaleOverrideKeys,
  getMergedResources,
  getUserOverrides,
  importUserOverrides,
  listUserOverrides,
  registerResourceApplier,
  removeUserOverride,
  remapUserOverride,
  restoreAndValidateAfterUpdate,
  setUserOverride,
  snapshotOverridesForUpdate
} from './user-overrides'

const storedStringMock = storedString as unknown as ReturnType<typeof vi.fn>
const persistStringMock = persistString as unknown as ReturnType<typeof vi.fn>

describe('user-overrides', () => {
  let currentStore: Record<string, string> = {}

  beforeEach(() => {
    currentStore = {}
    storedStringMock.mockImplementation((key: string) => currentStore[key] ?? null)
    persistStringMock.mockImplementation((key: string, value: null | string) => {
      if (value === null) {
        delete currentStore[key]
      } else {
        currentStore[key] = value
      }
    })
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('merges user overrides on top of the bundled translations', () => {
    const merged = getMergedResources()

    // Sanity: the merged resources expose the bundled `common` tree and we
    // can resolve a known key — proves the merge didn't drop base data.
    const common = merged.zh.translation.common as Record<string, string> | undefined
    expect(common?.save).toBe('保存')
  })

  it('persists a dotted key override and reads it back', () => {
    setUserOverride('zh', 'custom.welcome', '你好，世界')

    const overrides = getUserOverrides('zh')
    expect((overrides.custom as Record<string, string>).welcome).toBe('你好，世界')
  })

  it('removes an override and clears it from storage', () => {
    setUserOverride('zh', 'custom.farewell', '再见')
    removeUserOverride('zh', 'custom.farewell')

    const overrides = getUserOverrides('zh')
    expect((overrides.custom as Record<string, string> | undefined)?.farewell).toBeUndefined()
  })

  it('clears all overrides for a single language', () => {
    setUserOverride('zh', 'a.b', 'x')
    setUserOverride('en', 'a.b', 'y')

    clearUserOverrides('zh')

    expect(getUserOverrides('zh')).toEqual({})
    expect(getUserOverrides('en').a).toBeDefined()
  })

  it('pushes merged resources to the registered applier at runtime', () => {
    const calls: Array<{ language: string; bundle: Record<string, unknown> }> = []
    registerResourceApplier((language, bundle) => {
      calls.push({ language, bundle })
    })

    setUserOverride('zh', 'runtime.test', '运行时')

    expect(calls.length).toBeGreaterThan(0)
    expect(calls.some(call => call.language === 'zh')).toBe(true)
  })

  describe('update safety', () => {
    it('returns null on first run when no snapshot version is recorded', () => {
      // The mock's beforeEach leaves the store empty, so there's no prior
      // version marker — restoreAndValidateAfterUpdate should treat this as
      // a normal launch and return null.
      expect(restoreAndValidateAfterUpdate()).toBeNull()
    })

    it('returns null on subsequent runs of the same bundle version', () => {
      // Simulate a previous run that snapshotted the same bundle version
      // we're running now.
      currentStore['hermes.i18n.userOverrides.snapshotVersion'] = '2026-06-05'

      expect(restoreAndValidateAfterUpdate()).toBeNull()
    })

    it('flags override keys that no longer resolve in a newer bundle', () => {
      // Pretend the user is upgrading from a previous build that recorded a
      // different bundle version. We pre-seed an override for a key path
      // that exists in zh.json and one for a path that does not.
      currentStore['hermes.i18n.userOverrides.snapshotVersion'] = 'legacy-build'
      currentStore['hermes.i18n.userOverrides'] = JSON.stringify({
        en: {},
        zh: {
          // existing key — should be preserved
          common: { save: '保存文件' },
          // non-existent key — should be flagged as stale
          'a.key.that.no.longer.exists': '不会保留的旧翻译'
        }
      })

      const report = restoreAndValidateAfterUpdate()

      expect(report).not.toBeNull()
      expect(report?.preserved).toContain('zh:common.save')
      expect(report?.stale).toContain('zh:a.key.that.no.longer.exists')
    })

    it('prunes stale keys from the live override store but keeps them in the stale ledger', () => {
      currentStore['hermes.i18n.userOverrides.snapshotVersion'] = 'legacy-build'
      currentStore['hermes.i18n.userOverrides'] = JSON.stringify({
        en: {},
        zh: {
          'stale.key': 'stale value',
          common: { save: '保存' }
        }
      })

      restoreAndValidateAfterUpdate()

      const live = getUserOverrides('zh')
      expect((live as Record<string, unknown>).common).toBeDefined()
      expect((live as Record<string, unknown>)['stale.key']).toBeUndefined()

      const stale = getStaleOverrideKeys()
      expect(stale).toContain('zh:stale.key')
    })

    it('clears the stale ledger on demand', () => {
      currentStore['hermes.i18n.userOverrides.snapshotVersion'] = 'legacy-build'
      currentStore['hermes.i18n.userOverrides'] = JSON.stringify({ en: {}, zh: { 'stale.key': 'v' } })

      restoreAndValidateAfterUpdate()
      expect(getStaleOverrideKeys().length).toBeGreaterThan(0)

      clearStaleOverrideKeys()
      expect(getStaleOverrideKeys()).toEqual([])
    })

    it('snapshotOverridesForUpdate records a version marker that the next launch can compare against', () => {
      snapshotOverridesForUpdate()

      // After snapshotting, the version marker should match the in-test
      // BUNDLE_VERSION, so the next launch returns null (same build).
      const report = restoreAndValidateAfterUpdate()
      expect(report).toBeNull()
    })
  })

  describe('settings panel helpers', () => {
    it('lists overrides as a flat array of {key, value} pairs', () => {
      clearUserOverrides('zh')
      setUserOverride('zh', 'a.b.c', 'value-c')
      setUserOverride('zh', 'a.b.d', 'value-d')
      setUserOverride('zh', 'flat', 'value-flat')

      const list = listUserOverrides('zh')
      expect(list).toEqual(
        expect.arrayContaining([
          { key: 'a.b.c', value: 'value-c' },
          { key: 'a.b.d', value: 'value-d' },
          { key: 'flat', value: 'value-flat' }
        ])
      )
      expect(list.length).toBe(3)
    })

    it('remapUserOverride moves a value from one dotted key path to another', () => {
      clearUserOverrides('zh')
      setUserOverride('zh', 'old.section.text', '待迁移的值')

      const ok = remapUserOverride('zh', 'old.section.text', 'new.section.text')
      expect(ok).toBe(true)

      const list = listUserOverrides('zh')
      expect(list).toEqual([{ key: 'new.section.text', value: '待迁移的值' }])
    })

    it('remapUserOverride returns false when the source key is missing', () => {
      clearUserOverrides('zh')
      const ok = remapUserOverride('zh', 'never.set', 'new.key')
      expect(ok).toBe(false)
    })

    it('remapUserOverride prunes the empty old ancestor after moving', () => {
      clearUserOverrides('zh')
      setUserOverride('zh', 'parent.child', 'moved')

      remapUserOverride('zh', 'parent.child', 'other.key')

      const tree = getUserOverrides('zh') as Record<string, unknown>
      expect(tree.parent).toBeUndefined()
      expect((tree.other as Record<string, unknown>).key).toBe('moved')
    })

    it('exportUserOverrides returns the current store', () => {
      clearUserOverrides('zh')
      setUserOverride('zh', 'a', '1')
      const payload = exportUserOverrides()
      expect((payload.zh as Record<string, unknown>).a).toBe('1')
    })

    it('importUserOverrides replaces the store and reports the imported count', () => {
      clearUserOverrides('zh')
      const count = importUserOverrides({
        zh: { foo: { bar: 'baz' }, simple: 'value' },
        en: { hello: 'hi' }
      })

      expect(count).toBe(3)
      expect(listUserOverrides('zh')).toEqual(
        expect.arrayContaining([
          { key: 'foo.bar', value: 'baz' },
          { key: 'simple', value: 'value' }
        ])
      )
      expect((getUserOverrides('en') as Record<string, unknown>).hello).toBe('hi')
    })

    it('importUserOverrides ignores non-object payloads', () => {
      clearUserOverrides('zh')
      expect(importUserOverrides(null)).toBe(0)
      expect(importUserOverrides('string')).toBe(0)
      expect(importUserOverrides(42)).toBe(0)
    })
  })
})
