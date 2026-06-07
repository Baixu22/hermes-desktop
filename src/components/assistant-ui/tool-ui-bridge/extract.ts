// Shared helpers for turning Hermes tool args/result payloads (which are
// typed `unknown` coming out of the assistant-ui stream) into the strict
// SerializableX shape that the assistant-ui/tool-ui components expect.
//
// Each helper returns `null` when the payload doesn't cleanly match —
// callers use that as a signal to fall back to the existing tool-fallback
// rendering instead of forcing an awkward fit.

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function firstString(record: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const value = record[key]

    if (typeof value === 'string') {
      const trimmed = value.trim()

      if (trimmed) {
        return trimmed
      }
    }
  }

  return ''
}

function firstNumber(record: Record<string, unknown>, keys: readonly string[]): null | number {
  for (const key of keys) {
    const value = record[key]

    if (typeof value === 'number' && Number.isFinite(value)) {
      return value
    }

    if (typeof value === 'string') {
      const parsed = Number(value)

      if (Number.isFinite(parsed)) {
        return parsed
      }
    }
  }

  return null
}

function firstArray(record: Record<string, unknown>, keys: readonly string[]): unknown[] {
  for (const key of keys) {
    const value = record[key]

    if (Array.isArray(value)) {
      return value
    }

    if (isRecord(value)) {
      // Some backends wrap the real array one level deeper.
      for (const nested of Object.values(value)) {
        if (Array.isArray(nested)) {
          return nested
        }
      }
    }
  }

  return []
}

/**
 * Walk two sources (args, result) and return the first URL that looks like
 * an http(s) link. Used by the LinkPreview bridge for web_extract /
 * browser_navigate / web_search.
 */
const URL_PATTERN = /https?:\/\/[^\s'"<>)\]]+/i

export function findFirstUrl(...sources: unknown[]): string {
  for (const src of sources) {
    if (typeof src === 'string') {
      const match = src.match(URL_PATTERN)
      if (match) {
        return match[0]
      }
    } else if (isRecord(src)) {
      for (const value of Object.values(src)) {
        const found = findFirstUrl(value)
        if (found) {
          return found
        }
      }
    }
  }

  return ''
}

export function hostnameOf(value: string): string {
  try {
    const url = new URL(value)
    return url.hostname || value
  } catch {
    return value
  }
}

/**
 * Pull a structured image out of arbitrary tool args/result. Returns
 * either a fully-formed serializable image or `null` when the payload
 * doesn't clearly identify an image.
 */
export interface ExtractedImage {
  alt: string
  domain?: string
  href?: string
  src: string
  title?: string
}

const IMAGE_HOST_PATTERN = /\.(png|jpe?g|gif|webp|bmp|svg)(\?|#|$)/i
const DATA_IMAGE_PATTERN = /^data:image\//i

export function extractImage(...sources: unknown[]): ExtractedImage | null {
  for (const src of sources) {
    if (!isRecord(src)) {
      continue
    }

    const candidate =
      firstString(src, ['image_url', 'imageUrl', 'url', 'src', 'path', 'image_path']) ||
      firstString(src, ['output_url', 'asset_url'])

    if (!candidate) {
      continue
    }

    const isData = DATA_IMAGE_PATTERN.test(candidate)
    const isRemote = /^https?:\/\//i.test(candidate) && IMAGE_HOST_PATTERN.test(candidate)

    if (!isData && !isRemote) {
      continue
    }

    const href = findFirstUrl(src)
    const title = firstString(src, ['title', 'prompt', 'caption'])
    const alt = firstString(src, ['alt', 'description', 'prompt']) || title || 'Tool output'
    const domain = href ? hostnameOf(href) : hostnameOf(candidate)

    return {
      alt,
      domain: domain || undefined,
      href: href || undefined,
      src: candidate,
      title: title || undefined
    }
  }

  return null
}

export interface ExtractedWeather {
  conditionCode: string
  forecast: Array<{ conditionCode: string; label: string; tempMax: number; tempMin: number }>
  humidity?: number
  location: string
  temperature: number
  tempMax?: number
  tempMin?: number
  units: 'celsius' | 'fahrenheit'
  updatedAt?: string
  windSpeed?: number
}

const VALID_CONDITIONS = new Set([
  'clear',
  'partly-cloudy',
  'cloudy',
  'overcast',
  'fog',
  'drizzle',
  'rain',
  'heavy-rain',
  'thunderstorm',
  'snow',
  'sleet',
  'hail',
  'windy'
])

const PAYLOAD_UNWRAP_KEYS = ['data', 'result', 'output', 'response', 'payload'] as const

/**
 * Probe every named key (e.g. `location`, `temperature`) across the whole
 * source tree, depth-first. This is more forgiving than
 * `firstString` / `firstNumber`, which only check the top level — useful
 * when the LLM hands us `{ args: { location }, result: { temperature } }`
 * and the field we want lives under a different envelope from the
 * top-level keys.
 */
function findAnyString(value: unknown, keys: readonly string[], depth = 0): string {
  if (depth > 4 || !isRecord(value)) {
    return ''
  }

  for (const key of keys) {
    const inner = value[key]

    if (typeof inner === 'string') {
      const trimmed = inner.trim()

      if (trimmed) {
        return trimmed
      }
    }
  }

  for (const child of Object.values(value)) {
    const found = findAnyString(child, keys, depth + 1)

    if (found) {
      return found
    }
  }

  return ''
}

function findAnyNumber(value: unknown, keys: readonly string[], depth = 0): null | number {
  if (depth > 4 || !isRecord(value)) {
    return null
  }

  for (const key of keys) {
    const inner = value[key]
    const n = typeof inner === 'number' && Number.isFinite(inner) ? inner : typeof inner === 'string' ? Number(inner) : null

    if (n !== null && Number.isFinite(n)) {
      return n
    }
  }

  for (const child of Object.values(value)) {
    if (isRecord(child) || Array.isArray(child)) {
      const found = findAnyNumber(child, keys, depth + 1)

      if (found !== null) {
        return found
      }
    }
  }

  return null
}

/**
 * Unwrap the conventional payload envelope used by Hermes / MCP tool results.
 * Most backends return `{ result: { ... } }` or `{ output: { ... } }`; the
 * bridge wants the inner object so the field checks below can see the real
 * location / temperature / forecast. Plain primitives and unrecognized
 * objects are returned as is so callers don't lose the original value.
 */
function unwrapWeatherPayload(value: unknown, depth = 0): unknown {
  if (depth > 3 || !isRecord(value)) {
    return value
  }

  for (const key of PAYLOAD_UNWRAP_KEYS) {
    const inner = value[key]

    if (inner !== undefined && inner !== null) {
      return unwrapWeatherPayload(inner, depth + 1)
    }
  }

  return value
}

export function extractWeather(...sources: unknown[]): ExtractedWeather | null {
  for (const src of sources) {
    if (!isRecord(src)) {
      continue
    }

    // Recursively search the whole payload tree for a location and a
    // temperature. The LLM's tool result is often spread across
    // `{ args: { location }, result: { temperature } }` so a top-level
    // check would miss one of the two.
    const location = findAnyString(src, ['location', 'city', 'place', 'name'])
    const temperature = findAnyNumber(src, ['temperature', 'temp', 'temp_c', 'temp_f'])

    if (!location || temperature === null) {
      continue
    }

    // After we know the payload *is* a weather record, prefer the
    // unwrapped envelope for the rest of the field reads (condition,
    // units, forecast, etc.). That way `{ output: { condition,
    // forecast } }` works without copying every key check.
    const liveRecord: Record<string, unknown> = (() => {
      const unwrapped = unwrapWeatherPayload(src)
      return isRecord(unwrapped) ? unwrapped : src
    })()

    const conditionCode = firstString(liveRecord, ['condition', 'conditionCode', 'code', 'weather']).toLowerCase()
    const normalizedCondition = VALID_CONDITIONS.has(conditionCode) ? conditionCode : 'clear'

    const unitsRaw = firstString(liveRecord, ['units', 'unit']).toLowerCase()
    const units: 'celsius' | 'fahrenheit' = unitsRaw === 'celsius' || unitsRaw === 'metric' ? 'celsius' : 'fahrenheit'

    const tempMin = firstNumber(liveRecord, ['temp_min', 'tempMin', 'low', 'low_c', 'low_f']) ?? temperature
    const tempMax = firstNumber(liveRecord, ['temp_max', 'tempMax', 'high', 'high_c', 'high_f']) ?? temperature

    const windSpeed = firstNumber(liveRecord, ['wind', 'windSpeed', 'wind_kph', 'wind_mph']) ?? undefined
    const humidity = firstNumber(liveRecord, ['humidity']) ?? undefined
    const updatedAt = firstString(liveRecord, ['updatedAt', 'updated_at', 'observed_at']) || undefined

    const forecastRaw = firstArray(liveRecord, ['forecast', 'daily', 'days'])
    const forecast = forecastRaw
      .map((entry, index): ExtractedWeather['forecast'][number] | null => {
        if (!isRecord(entry)) {
          return null
        }

        const dayTemp = firstNumber(entry, ['temp_max', 'tempMax', 'high']) ?? temperature
        const dayLow = firstNumber(entry, ['temp_min', 'tempMin', 'low']) ?? dayTemp
        const dayCondition = firstString(entry, ['condition', 'conditionCode', 'code']).toLowerCase()
        const normalizedDay = VALID_CONDITIONS.has(dayCondition) ? dayCondition : normalizedCondition
        const label = firstString(entry, ['label', 'day', 'date']) || `Day ${index + 1}`

        return { conditionCode: normalizedDay, label, tempMax: dayTemp, tempMin: dayLow }
      })
      .filter((entry): entry is ExtractedWeather['forecast'][number] => entry !== null)
      .slice(0, 7)

    return {
      conditionCode: normalizedCondition,
      forecast: forecast.length > 0
        ? forecast
        : [{ conditionCode: normalizedCondition, label: 'Today', tempMax, tempMin }],
      humidity,
      location,
      temperature,
      tempMax,
      tempMin,
      units,
      updatedAt,
      windSpeed
    }
  }

  return null
}

export { firstString, firstNumber, findFirstString, isRecord }

function findFirstString(record: Record<string, unknown>, keys: readonly string[]): string {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (trimmed) {
        return trimmed
      }
    }
  }
  return ''
}
