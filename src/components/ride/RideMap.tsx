import { useEffect, useRef, useState } from 'react'
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { boundsOf } from '../../lib/geo'
import { accentColor, currentMode, type Mode } from '../../lib/palette'
import type { LngLat } from '../../lib/types'

const DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark'
const LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron'

export interface MapLine {
  id: string
  path: LngLat[]
  active?: boolean
}

export interface MapPin {
  id: string
  lng: number
  lat: number
  tone: 'spot' | 'glow' | 'origin' | 'pick' | 'me'
  label?: string
}

interface Props {
  lines?: MapLine[]
  pins?: MapPin[]
  focus?: LngLat[]
  onLineClick?: (id: string) => void
  onPinClick?: (id: string) => void
  onMapClick?: (lngLat: LngLat) => void
  onPinMove?: (id: string, lngLat: LngLat) => void
  onPinRemove?: (id: string) => void
  className?: string
  interactive?: boolean
}

const PIN_COLORS: Record<MapPin['tone'], string> = {
  spot: '#9b9a94',
  glow: '#ff8a1f',
  origin: '#4ea1ff',
  pick: '#ffd166',
  me: '#2f80ff',
}

function linesGeoJson(lines: MapLine[]) {
  return {
    type: 'FeatureCollection' as const,
    features: lines.map((l) => ({
      type: 'Feature' as const,
      properties: { id: l.id, active: l.active ? 1 : 0 },
      geometry: { type: 'LineString' as const, coordinates: l.path },
    })),
  }
}

export default function RideMap({ lines = [], pins = [], focus, onLineClick, onPinClick, onMapClick, onPinMove, onPinRemove, className, interactive = true }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MLMap | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const [loaded, setLoaded] = useState(false)
  const [paletteTick, setPaletteTick] = useState(0)
  const [mode, setMode] = useState<Mode>(currentMode)
  const handlers = useRef({ onLineClick, onPinClick, onMapClick, onPinMove, onPinRemove })
  handlers.current = { onLineClick, onPinClick, onMapClick, onPinMove, onPinRemove }

  useEffect(() => {
    if (!el.current) return
    setLoaded(false)
    const styles = mode === 'light' ? [LIGHT_STYLE, DARK_STYLE] : [DARK_STYLE, LIGHT_STYLE]
    let styleIndex = 0
    const m = new maplibregl.Map({
      container: el.current,
      style: styles[0],
      center: [-97.6, 31.2],
      zoom: 5.4,
      attributionControl: { compact: true },
      interactive,
    })
    map.current = m
    m.on('error', () => {
      if (!m.isStyleLoaded() && styleIndex < styles.length - 1) {
        styleIndex++
        m.setStyle(styles[styleIndex])
      }
    })
    m.on('load', () => {
      m.addSource('routes', { type: 'geojson', data: linesGeoJson([]) })
      m.addLayer({
        id: 'routes-casing',
        type: 'line',
        source: 'routes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#000000', 'line-opacity': 0.55, 'line-width': ['case', ['==', ['get', 'active'], 1], 9, 5] },
      })
      m.addLayer({
        id: 'routes-line',
        type: 'line',
        source: 'routes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['==', ['get', 'active'], 1], accentColor(), '#c9b79c'],
          'line-opacity': ['case', ['==', ['get', 'active'], 1], 1, 0.55],
          'line-width': ['case', ['==', ['get', 'active'], 1], 5, 2.5],
        },
      })
      m.on('click', 'routes-line', (e) => {
        const id = e.features?.[0]?.properties?.id
        if (id) handlers.current.onLineClick?.(String(id))
      })
      m.on('mouseenter', 'routes-line', () => (m.getCanvas().style.cursor = 'pointer'))
      m.on('mouseleave', 'routes-line', () => (m.getCanvas().style.cursor = ''))
      m.on('click', (e) => handlers.current.onMapClick?.([e.lngLat.lng, e.lngLat.lat]))
      setLoaded(true)
    })
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
    }
  }, [interactive, mode])

  useEffect(() => {
    const onPalette = () => {
      setPaletteTick((n) => n + 1)
      setMode(currentMode())
      const m = map.current
      if (m && m.getLayer('routes-line')) m.setPaintProperty('routes-line', 'line-color', ['case', ['==', ['get', 'active'], 1], accentColor(), '#c9b79c'])
    }
    window.addEventListener('rw-palette', onPalette)
    return () => window.removeEventListener('rw-palette', onPalette)
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m || !loaded) return
    const src = m.getSource('routes') as GeoJSONSource | undefined
    const sorted = [...lines].sort((a, b) => Number(!!a.active) - Number(!!b.active))
    src?.setData(linesGeoJson(sorted))
  }, [lines, loaded])

  useEffect(() => {
    const m = map.current
    if (!m || !loaded) return
    markers.current.forEach((mk) => mk.remove())
    markers.current = pins.map((p) => {
      const node = document.createElement('button')
      node.type = 'button'
      node.setAttribute('aria-label', p.label ?? 'Map pin')
      const size = p.tone === 'origin' ? 14 : p.tone === 'pick' ? 18 : p.tone === 'me' ? 18 : 16
      const border = p.tone === 'me' ? '3px solid #ffffff' : '2px solid #0b0c0e'
      const color = p.tone === 'glow' ? accentColor() : PIN_COLORS[p.tone]
      const halo = p.tone === 'me' ? '0 0 0 8px #2f80ff40' : `0 0 0 2px ${color}55${p.tone === 'glow' ? `,0 0 14px ${color}cc` : ''}`
      node.style.cssText = `width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${border};box-shadow:${halo};cursor:pointer;padding:0${p.tone === 'me' ? ';z-index:5' : ''}`
      node.addEventListener('click', (ev) => {
        ev.stopPropagation()
        handlers.current.onPinClick?.(p.id)
      })
      node.addEventListener('contextmenu', (ev) => {
        ev.preventDefault()
        ev.stopPropagation()
        handlers.current.onPinRemove?.(p.id)
      })
      const mk = new maplibregl.Marker({ element: node, draggable: !!handlers.current.onPinMove && p.tone !== 'me' }).setLngLat([p.lng, p.lat]).addTo(m)
      mk.on('dragend', () => {
        const at = mk.getLngLat()
        handlers.current.onPinMove?.(p.id, [at.lng, at.lat])
      })
      if (p.label) node.title = p.label
      return mk
    })
  }, [pins, loaded, paletteTick])

  const focusKey = focus ? JSON.stringify(focus.length > 6 ? [focus[0], focus[focus.length - 1], focus.length] : focus) : ''
  useEffect(() => {
    const m = map.current
    if (!m || !loaded || !focus?.length) return
    if (focus.length === 1) {
      m.easeTo({ center: focus[0], zoom: Math.max(m.getZoom(), 10), duration: 700 })
      return
    }
    m.fitBounds(boundsOf(focus), { padding: 48, duration: 700, maxZoom: 12 })
  }, [focusKey, loaded])

  return <div ref={el} className={className ?? 'h-full w-full'} />
}
