import type { TrafficPattern } from './types'
import { isWeekend } from './time'

const WEEKDAY: Record<TrafficPattern, number[]> = {
  metro: [0.05, 0.05, 0.05, 0.05, 0.1, 0.3, 0.7, 0.95, 0.9, 0.6, 0.45, 0.45, 0.5, 0.45, 0.5, 0.7, 0.9, 1, 0.85, 0.55, 0.35, 0.25, 0.15, 0.1],
  exurb: [0.05, 0.05, 0.05, 0.05, 0.1, 0.25, 0.55, 0.75, 0.65, 0.4, 0.3, 0.3, 0.35, 0.3, 0.35, 0.5, 0.7, 0.75, 0.6, 0.35, 0.2, 0.15, 0.1, 0.05],
  rural: [0.02, 0.02, 0.02, 0.02, 0.05, 0.1, 0.2, 0.25, 0.2, 0.15, 0.15, 0.15, 0.2, 0.15, 0.15, 0.2, 0.25, 0.25, 0.2, 0.12, 0.08, 0.05, 0.03, 0.02],
  tourist: [0.02, 0.02, 0.02, 0.02, 0.03, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.3, 0.3, 0.3, 0.3, 0.25, 0.25, 0.2, 0.15, 0.1, 0.05, 0.03, 0.02, 0.02],
}

const WEEKEND: Record<TrafficPattern, number[]> = {
  metro: [0.15, 0.1, 0.08, 0.05, 0.05, 0.08, 0.15, 0.25, 0.35, 0.5, 0.6, 0.65, 0.65, 0.65, 0.6, 0.6, 0.6, 0.55, 0.5, 0.45, 0.4, 0.3, 0.25, 0.2],
  exurb: [0.08, 0.05, 0.05, 0.03, 0.03, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.55, 0.55, 0.5, 0.5, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.15, 0.1, 0.08],
  rural: [0.02, 0.02, 0.02, 0.02, 0.02, 0.03, 0.06, 0.1, 0.15, 0.2, 0.25, 0.25, 0.25, 0.25, 0.25, 0.2, 0.2, 0.15, 0.12, 0.1, 0.06, 0.04, 0.03, 0.02],
  tourist: [0.03, 0.02, 0.02, 0.02, 0.02, 0.05, 0.15, 0.35, 0.6, 0.8, 0.9, 0.9, 0.85, 0.85, 0.8, 0.75, 0.65, 0.5, 0.35, 0.2, 0.1, 0.06, 0.04, 0.03],
}

export function trafficAt(pattern: TrafficPattern, day: number, hour: number): number {
  const table = isWeekend(day) ? WEEKEND : WEEKDAY
  return (table[pattern] ?? table.rural)[((hour % 24) + 24) % 24]
}

export const TRAFFIC_LABEL: Record<TrafficPattern, string> = {
  metro: 'City commuter road',
  exurb: 'Suburban commuter road',
  rural: 'Quiet rural road',
  tourist: 'Busy with tourists on weekends',
}
