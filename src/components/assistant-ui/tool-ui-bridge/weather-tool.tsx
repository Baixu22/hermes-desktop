'use client'

import { type ToolCallMessagePartProps } from '@assistant-ui/react'
import { useMemo } from 'react'

import { WeatherWidget } from '@/components/tool-ui/weather-widget/weather-widget-container'
import type { WeatherConditionCode, WeatherWidgetRuntimeProps } from '@/components/tool-ui/weather-widget/schema-runtime'

import { extractWeather, type ExtractedWeather } from './extract'

const VALID_CONDITION_CODES: ReadonlySet<WeatherConditionCode> = new Set<WeatherConditionCode>([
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

function asConditionCode(value: string): WeatherConditionCode {
  return VALID_CONDITION_CODES.has(value as WeatherConditionCode) ? (value as WeatherConditionCode) : 'clear'
}

function toWidgetProps(extracted: ExtractedWeather, toolCallId: string | undefined): WeatherWidgetRuntimeProps {
  const id = `weather-${toolCallId ?? extracted.location.toLowerCase().replace(/\s+/g, '-')}`

  return {
    version: '3.1',
    id,
    location: { name: extracted.location },
    units: { temperature: extracted.units },
    current: {
      conditionCode: asConditionCode(extracted.conditionCode),
      temperature: extracted.temperature,
      tempMax: extracted.tempMax ?? extracted.temperature,
      tempMin: extracted.tempMin ?? extracted.temperature,
      windSpeed: extracted.windSpeed,
      precipitationLevel: extracted.humidity && extracted.humidity >= 80 ? 'moderate' : 'none'
    },
    forecast: extracted.forecast.map(day => ({
      conditionCode: asConditionCode(day.conditionCode),
      label: day.label,
      tempMax: day.tempMax,
      tempMin: day.tempMin
    })),
    time: {},
    updatedAt: extracted.updatedAt
  }
}

/**
 * Renders the assistant-ui/tool-ui `WeatherWidget` when a tool's args or
 * result describe a location + temperature. Falls back to `null` so the
 * caller's `ChainToolFallback` can delegate to the standard
 * `ToolFallback` chrome for non-weather payloads.
 */
export function WeatherToolBridge({ args, result, toolCallId }: ToolCallMessagePartProps) {
  const payload = useMemo(() => extractWeather(args, result), [args, result])

  if (!payload) {
    return null
  }

  return (
    <div className="my-1.5">
      <WeatherWidget {...toWidgetProps(payload, toolCallId)} />
    </div>
  )
}
