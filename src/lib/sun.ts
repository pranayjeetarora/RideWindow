import SunCalc from 'suncalc'

export interface SunDay {
  sunrise: Date
  sunset: Date
  goldenStart: Date
  goldenMorningEnd: Date
  sunsetAzimuth: number
  sunriseAzimuth: number
}

function compassAzimuth(date: Date, lat: number, lng: number): number {
  const az = SunCalc.getPosition(date, lat, lng).azimuth
  return (((az * 180) / Math.PI + 180) % 360 + 360) % 360
}

const ymdFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' })

export function sunDay(date: Date, lat: number, lng: number): SunDay {
  const noon = new Date(`${ymdFmt.format(date)}T18:00:00Z`)
  const t = SunCalc.getTimes(noon, lat, lng)
  return {
    sunrise: t.sunrise,
    sunset: t.sunset,
    goldenStart: t.goldenHour,
    goldenMorningEnd: t.goldenHourEnd,
    sunsetAzimuth: compassAzimuth(t.sunset, lat, lng),
    sunriseAzimuth: compassAzimuth(t.sunrise, lat, lng),
  }
}

export function angleGap(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360)
  return d > 180 ? 360 - d : d
}

export function lightAt(facing: number, lat: number, lng: number, date: Date): { score: number; label: string } {
  const alt = (SunCalc.getPosition(date, lat, lng).altitude * 180) / Math.PI
  if (alt < -6) return { score: 0, label: 'Dark' }
  const gap = angleGap(facing, compassAzimuth(date, lat, lng))
  const low = alt <= 12
  const height = alt <= 0 ? 0.85 : low ? 1 : alt <= 25 ? 0.7 : alt <= 45 ? 0.4 : 0.2
  if (gap <= 50) return { score: height * 0.8, label: low ? 'Low sun in frame, silhouettes' : 'Sun in frame, harsh' }
  if (gap >= 130) return { score: height, label: low ? 'Warm light on your bike' : 'Sun behind the camera' }
  return { score: height * 0.65, label: 'Side light' }
}

export type SpotLight = 'sunset-backdrop' | 'golden-on-bike' | 'sunrise-backdrop' | 'morning-light' | 'anytime'

export interface SpotVerdict {
  light: SpotLight
  label: string
  detail: string
  bestAt: Date | null
  tonight: boolean
}

export function spotVerdict(facing: number, lat: number, lng: number, date: Date): SpotVerdict {
  const day = sunDay(date, lat, lng)
  const toSunset = angleGap(facing, day.sunsetAzimuth)
  const awayFromSunset = angleGap(facing, (day.sunsetAzimuth + 180) % 360)
  const toSunrise = angleGap(facing, day.sunriseAzimuth)
  const awayFromSunrise = angleGap(facing, (day.sunriseAzimuth + 180) % 360)
  if (toSunset <= 50) {
    return { light: 'sunset-backdrop', label: 'Sunset backdrop', detail: 'The sun sets in frame behind your bike. Shoot silhouettes.', bestAt: day.goldenStart, tonight: true }
  }
  if (awayFromSunset <= 50) {
    return { light: 'golden-on-bike', label: 'Golden light on bike', detail: 'Low sun lights up your bike and the view from behind the camera.', bestAt: day.goldenStart, tonight: true }
  }
  if (toSunrise <= 50) {
    return { light: 'sunrise-backdrop', label: 'Sunrise backdrop', detail: 'The sun comes up in frame. Worth the early alarm.', bestAt: day.sunrise, tonight: false }
  }
  if (awayFromSunrise <= 50) {
    return { light: 'morning-light', label: 'Morning light', detail: 'Soft morning sun falls on the scene.', bestAt: day.goldenMorningEnd, tonight: false }
  }
  return { light: 'anytime', label: 'Side light', detail: 'Light comes from the side all day. Good for texture, no bad hour.', bestAt: null, tonight: false }
}
