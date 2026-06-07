'use client'

import { type FC, useMemo } from 'react'

import { WeatherWidget } from '@/components/tool-ui/weather-widget/weather-widget-container'
import type { WeatherConditionCode, WeatherWidgetRuntimeProps } from '@/components/tool-ui/weather-widget/schema-runtime'

// ─── Bilingual condition detection ──────────────────────────────
//
// Matched in order: the first `RegExp` that fires wins.  Chinese
// keywords come after emoji / English so that `rain` doesn't
// accidentally trigger on e.g. "rainbow".
const CONDITION_KEYWORDS: ReadonlyArray<readonly [RegExp, WeatherConditionCode]> = [
  [/thunder\w*|lightning|⛈️|🌩️|雷阵雨|雷暴|雷电/u, 'thunderstorm'],
  [/heavy\s+rain|downpour|\b大暴雨\b|\b特大暴雨\b|\b大(到)?暴雨\b|\b暴雨\b/u, 'heavy-rain'],
  [/\brain\w*|showers?\b|\bdrizzle\b|🌧️|🌦️|阵雨|小雨|中雨|零星.*雨|局部.*雨/u, 'rain'],
  [/\bsnow\w*|blizzard|flurr(ies|y)|❄️|🌨️|雪|暴风雪/u, 'snow'],
  [/\bsleet\b|雨夹雪|冻雨/u, 'sleet'],
  [/\bhail\b|冰雹/u, 'hail'],
  [/\bfog(?:gy)?\b|\bmist\b|\bhaze\b|🌫️|雾|霾|薄雾/u, 'fog'],
  [/\bovercast\b|阴天|阴\b/u, 'overcast'],
  [/\bcloudy\b|☁️|多云/u, 'cloudy'],
  [/partly\s+cloudy|mostly\s+cloudy|少云|晴间多云/u, 'partly-cloudy'],
  [/\bwindy\b|\bgust|💨|大风|狂风|强风/u, 'windy'],
  [/\bclear\b|☀️|\bsunny\b|🌞|🌤️|\b晴\b/u, 'clear']
]

// ─── Regex extractors ───────────────────────────────────────────

/**
 * Temperature: `30°C`, `30°C（体感22°C）`, `30度`, `最高 32°C`, `最低 18°F`,
 * `28°C，西风 18 km/h`.  All forms return [full, number, unit].
 */
const TEMPERATURE_RE = /(\d+(?:\.\d)?)\s*[°度℃℉]\s*([CF])?(?:[（(](?:体感\d+[°度℃℉]?)[）)])?/g

/** Humidity: `humidity: 34%`, `湿度 67%`, `相对湿度 67%`. */
const HUMIDITY_RE = /(?:humidity|湿度|相对湿度)[:\s]*(\d+(?:\.\d+)?)\s*%/gi

/** Wind speed: `18 km/h`, `18-21 km/h` (take the first), `西北风 18 km/h`.
 *  Returns [full, number]. */
const WIND_RE = /(?:风(?:速|力)?|wind(?:\s+speed)?)[:\s]*(\d+(?:\.\d+)?)(?:\s*-\s*\d+(?:\.\d+)?)?\s*(?:km\/h|mph|m\/s|kph|kmh|级)/gi

/**
 * Location — Western: `in Bengbu, China`, `for New York`, `of Tokyo`.
 * Chinese: `蚌埠 (Bengbu, China)`, `北京 天气`, `上海天气预报`.
 */
const LOCATION_RE_CN = /([\u4e00-\u9fff]{2,10})(?:市|县|区)?(?:\s*\([^)]+\))?\s*(?:天气|预报|今日|明天|当地|未来)/u
const LOCATION_RE_EN = /(?:in|for|of|at)\s+([A-Z][\p{L}\p{M}']+(?:\s+[A-Z][\p{L}\p{M}']+)*)/u

/** Purely-emoji-based weather hint — at least one weather emoji. */
const WEATHER_EMOJI_RE = /[☀☁⛅🌤🌥🌦🌧🌨🌩🌪🌫🌬🌀🌈⚡❄💧💨🌞]/u

// ─── Types ──────────────────────────────────────────────────────

interface ParsedWeather {
  conditionCode: WeatherConditionCode
  humidity: null | number
  location: string
  tempMax: number
  tempMin: number
  temperature: number
  units: 'celsius' | 'fahrenheit'
  windSpeed: null | number
}

// ─── Helpers ────────────────────────────────────────────────────

/** Walk the priority list; first match wins. */
function detectCondition(text: string): WeatherConditionCode {
  for (const [re, code] of CONDITION_KEYWORDS) {
    if (re.test(text)) {
      return code
    }
  }
  return WEATHER_EMOJI_RE.test(text) ? 'clear' : 'clear'
}

/** Strip markdown noise (bold, italic, table pipes, code fences) but
 *  keep the raw content lines so our regexes still fire. */
function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')   // bold
    .replace(/\*(.+?)\*/g, '$1')        // italic
    .replace(/__?(.+?)__?/g, '$1')      // alt bold/italic
    .replace(/`{1,3}[^`]*`{1,3}/g, '') // inline code
    .replace(/\|/g, ' ')                // table pipes → space
    .replace(/---+/g, ' ')              // horizontal rules
    .replace(/^[#>*-]+\s*/gm, '')       // headings / list bullets
    .replace(/\s+/g, ' ')               // collapse whitespace
}

/** Pick every distinct temperature value from the text. */
function extractAllTemperatures(text: string): number[] {
  const seen = new Set<number>()
  const values: number[] = []

  TEMPERATURE_RE.lastIndex = 0
  for (let m = TEMPERATURE_RE.exec(text); m !== null; m = TEMPERATURE_RE.exec(text)) {
    const v = Number(m[1])
    if (Number.isFinite(v) && !seen.has(v)) {
      seen.add(v)
      values.push(v)
    }
  }
  return values
}

// ─── Parse ──────────────────────────────────────────────────────

function parseWeatherFromText(raw: string): ParsedWeather | null {
  if (!raw) {
    return null
  }

  const text = stripMarkdown(raw)

  // 1. Location — try Chinese first (most of our user's cases).
  let location = ''

  const cnMatch = text.match(LOCATION_RE_CN)
  if (cnMatch) {
    location = cnMatch[1]
  } else {
    const enMatch = text.match(LOCATION_RE_EN)
    if (enMatch) {
      location = enMatch[1]
    }
  }

  // Fallback: extract the first proper-noun-looking phrase from the
  // first line (e.g. "蚌埠 (Bengbu, China)").
  if (!location) {
    const firstLine = raw.split('\n')[0] ?? ''
    const cnOnly = firstLine.match(/^[\u4e00-\u9fff]{2,10}/u)
    if (cnOnly) {
      location = cnOnly[0]
    }
  }

  if (!location) {
    return null
  }

  // 2. Temperatures — collect all numeric temps, pick median / max / min.
  const temps = extractAllTemperatures(text)
  if (temps.length === 0) {
    return null
  }

  const sorted = [...temps].sort((a, b) => a - b)
  const middle = sorted[Math.floor(sorted.length / 2)]
  const tempMax = Math.max(...temps)
  const tempMin = Math.min(...temps)

  // 3. Unit detection (default celsius).
  let unit: 'celsius' | 'fahrenheit' = 'celsius'

  TEMPERATURE_RE.lastIndex = 0
  for (let m = TEMPERATURE_RE.exec(text); m !== null; m = TEMPERATURE_RE.exec(text)) {
    const u = (m[2] ?? '').toUpperCase()
    if (u === 'F') {
      unit = 'fahrenheit'
      break
    }
  }

  // 4. Humidity.
  HUMIDITY_RE.lastIndex = 0
  const humidityMatch = HUMIDITY_RE.exec(text)
  const humidityRaw = humidityMatch ? Number(humidityMatch[1]) : 0
  const humidity = Number.isFinite(humidityRaw) && humidityRaw > 0 ? humidityRaw : null

  // 5. Wind speed.
  WIND_RE.lastIndex = 0
  const windMatch = WIND_RE.exec(text)
  const windRaw = windMatch ? Number(windMatch[1]) : 0
  const windSpeed = Number.isFinite(windRaw) && windRaw > 0 ? windRaw : null

  // 6. Condition — search the raw text so emoji aren't stripped.
  const conditionCode = detectCondition(raw)

  // 7. Guard: at least a plausible temperature spread (max-min < 80℃).
  if (tempMax - tempMin > 80) {
    return null
  }

  return {
    conditionCode,
    humidity,
    location,
    tempMax: sorted.length > 1 ? tempMax : middle,
    tempMin: sorted.length > 1 ? tempMin : middle,
    temperature: middle,
    units: unit,
    windSpeed
  }
}

// ─── Widget props builder ───────────────────────────────────────

function toWidgetProps(parsed: ParsedWeather, fallbackId: string): WeatherWidgetRuntimeProps {
  return {
    version: '3.1',
    id: `weather-text-${fallbackId}`,
    location: { name: parsed.location },
    units: { temperature: parsed.units },
    current: {
      conditionCode: parsed.conditionCode,
      temperature: parsed.temperature,
      tempMax: parsed.tempMax,
      tempMin: parsed.tempMin,
      windSpeed: parsed.windSpeed ?? undefined,
      precipitationLevel: parsed.humidity !== null && parsed.humidity >= 80 ? 'moderate' : 'none'
    },
    forecast: [],
    time: {}
  }
}

// ─── Component ──────────────────────────────────────────────────

/**
 * `MessageTextEnhancer` sits above `MessagePrimitive.Parts`. It sniffs
 * the LLM's plain-text response for a weather shape, including:
 * - Chinese city names (蚌埠, 北京, …)
 * - Chinese condition keywords (晴, 多云, 雨, …)
 * - Markdown tables with temperature / wind / humidity columns
 * - Emoji-based hints (☀️ 🌞 ☁️ 🌧️)
 *
 * When matched, a `WeatherWidget` card is rendered above the original
 * markdown. When unmatched, `null` is returned.
 */
export const MessageTextEnhancer: FC<{ text: string; messageId: string }> = ({ text, messageId }) => {
  const widget = useMemo(() => {
    const parsed = parseWeatherFromText(text)
    if (!parsed) {
      return null
    }
    return toWidgetProps(parsed, messageId)
  }, [messageId, text])

  if (!widget) {
    return null
  }

  return (
    <div className="my-1.5">
      <WeatherWidget {...widget} />
    </div>
  )
}
