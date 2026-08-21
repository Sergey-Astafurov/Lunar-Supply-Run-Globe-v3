import type { GeoPoint, Point, Zone, ZoneId } from './types'

export const MAP_WIDTH = 1000
export const MAP_HEIGHT = 700

export const MOON_CENTER: Point = { x: 500, y: 350 }
export const MOON_RADIUS = 328

export const BASE_GEO: GeoPoint = { lat: -6, lon: -32 }

export const ZONES: Zone[] = [
  {
    id: 'mare',
    name: 'Море Спокойствия',
    speedMult: 1.0,
    riskAdd: 0.05,
    fill: '#3ec6c9',
  },
  {
    id: 'craters',
    name: 'Поле кратеров',
    speedMult: 1.35,
    riskAdd: 0.18,
    fill: '#e8a14a',
  },
  {
    id: 'highlands',
    name: 'Нагорье',
    speedMult: 1.55,
    riskAdd: 0.22,
    fill: '#8fd17a',
  },
  {
    id: 'darkside',
    name: 'Тёмная сторона',
    speedMult: 1.85,
    riskAdd: 0.38,
    fill: '#c9a0ff',
  },
]

export function zoneById(id: ZoneId): Zone {
  const zone = ZONES.find((item) => item.id === id)
  if (!zone) {
    throw new Error(`Unknown zone: ${id}`)
  }
  return zone
}
