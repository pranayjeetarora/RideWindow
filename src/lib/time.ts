export const TIME_ZONE = 'America/Chicago'

const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
})

export function localParts(date: Date): { day: number; hour: number; minute: number } {
  const parts = partsFmt.formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return { day: days.indexOf(get('weekday')), hour: Number(get('hour')) % 24, minute: Number(get('minute')) }
}

export function isWeekend(day: number): boolean {
  return day === 0 || day === 6
}

const clockFmt = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' })
const dayClockFmt = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, weekday: 'short', hour: 'numeric', minute: '2-digit' })

export function clock(date: Date): string {
  return clockFmt.format(date)
}

export function dayClock(date: Date): string {
  return dayClockFmt.format(date)
}

const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

export function hhmm(date: Date): string {
  const { hour, minute } = localParts(date)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function todayAt(base: Date, time: string): Date | null {
  const m = /^(\d{2}):(\d{2})$/.exec(time)
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null
  const guess = new Date(`${ymdFmt.format(base)}T${time}:00Z`)
  const local = localParts(guess)
  const diff = (((Number(m[1]) * 60 + Number(m[2]) - (local.hour * 60 + local.minute)) % 1440) + 1440) % 1440
  return new Date(guess.getTime() + diff * 60_000)
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000)
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} hr ${rest} min` : `${h} hr`
}

export function hourBucket(date: Date): string {
  const d = new Date(date)
  d.setUTCMinutes(0, 0, 0)
  return d.toISOString().slice(0, 13)
}
