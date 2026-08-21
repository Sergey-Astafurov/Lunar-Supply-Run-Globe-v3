import { MOON_CENTER, MOON_RADIUS } from './map'
import type { GeoPoint, Vec3 } from './types'

export const VISIBLE_EPS = 0.08
export const ARC_TO_UNIT = 16
export const PITCH_MAX = 55
export const CLICK_SLOP_PX = 8
export const DRAG_DEG_PER_PX = 180 / (Math.PI * MOON_RADIUS)
export const CAMERA_EASE_MS = 280

export interface ProjectedPoint extends Vec3 {
  visible: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI
}

export function normalizeLon(lon: number): number {
  let value = lon
  while (value > 180) value -= 360
  while (value <= -180) value += 360
  return value
}

export function shortestDeg(from: number, to: number): number {
  return normalizeLon(to - from)
}

export function latLonToXyz(lat: number, lon: number): Vec3 {
  const phi = degToRad(lat)
  const lambda = degToRad(lon)
  return {
    x: Math.cos(phi) * Math.sin(lambda),
    y: Math.sin(phi),
    z: Math.cos(phi) * Math.cos(lambda),
  }
}

export function xyzToLatLon(vec: Vec3): GeoPoint {
  const mag = Math.hypot(vec.x, vec.y, vec.z) || 1
  const lat = radToDeg(Math.asin(clamp(vec.y / mag, -1, 1)))
  const lon = radToDeg(Math.atan2(vec.x, vec.z))
  return { lat, lon: normalizeLon(lon) }
}

export function rotateY(vec: Vec3, yawDeg: number): Vec3 {
  const angle = degToRad(-yawDeg)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    x: vec.x * cos + vec.z * sin,
    y: vec.y,
    z: -vec.x * sin + vec.z * cos,
  }
}

export function rotateX(vec: Vec3, pitchDeg: number): Vec3 {
  const angle = degToRad(-pitchDeg)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    x: vec.x,
    y: vec.y * cos - vec.z * sin,
    z: vec.y * sin + vec.z * cos,
  }
}

export function project(lat: number, lon: number, yaw: number, pitch: number): ProjectedPoint {
  const rotated = rotateX(rotateY(latLonToXyz(lat, lon), yaw), pitch)
  return {
    x: MOON_CENTER.x + rotated.x * MOON_RADIUS,
    y: MOON_CENTER.y - rotated.y * MOON_RADIUS,
    z: rotated.z,
    visible: rotated.z > VISIBLE_EPS,
  }
}

export function projectGeo(geo: GeoPoint, yaw: number, pitch: number): ProjectedPoint {
  return project(geo.lat, geo.lon, yaw, pitch)
}

export function angularDistanceRad(a: GeoPoint, b: GeoPoint): number {
  const left = latLonToXyz(a.lat, a.lon)
  const right = latLonToXyz(b.lat, b.lon)
  const dot = clamp(left.x * right.x + left.y * right.y + left.z * right.z, -1, 1)
  return Math.acos(dot)
}

export function mapDistance(a: GeoPoint, b: GeoPoint): number {
  return angularDistanceRad(a, b) * ARC_TO_UNIT
}

export function slerpGeo(a: GeoPoint, b: GeoPoint, t: number): GeoPoint {
  const from = latLonToXyz(a.lat, a.lon)
  const to = latLonToXyz(b.lat, b.lon)
  const dot = clamp(from.x * to.x + from.y * to.y + from.z * to.z, -1, 1)
  const omega = Math.acos(dot)
  if (omega < 1e-6) return { lat: a.lat, lon: a.lon }
  const sin = Math.sin(omega)
  const w0 = Math.sin((1 - t) * omega) / sin
  const w1 = Math.sin(t * omega) / sin
  return xyzToLatLon({
    x: from.x * w0 + to.x * w1,
    y: from.y * w0 + to.y * w1,
    z: from.z * w0 + to.z * w1,
  })
}

export function applyDrag(yaw: number, pitch: number, dx: number, dy: number): { yaw: number; pitch: number } {
  return {
    yaw: normalizeLon(yaw - dx * DRAG_DEG_PER_PX),
    pitch: clamp(pitch + dy * DRAG_DEG_PER_PX, -PITCH_MAX, PITCH_MAX),
  }
}

export function lookAt(geo: GeoPoint): { yaw: number; pitch: number } {
  return {
    yaw: normalizeLon(geo.lon),
    pitch: clamp(geo.lat, -45, 45),
  }
}

export function isGeo(point: { lat?: number; lon?: number } | null | undefined): point is GeoPoint {
  return point != null && Number.isFinite(point.lat) && Number.isFinite(point.lon)
}

export function sampleArc(a: GeoPoint, b: GeoPoint, steps = 18): GeoPoint[] {
  return Array.from({ length: steps + 1 }, (_, index) => slerpGeo(a, b, index / steps))
}

export function projectedPathD(
  points: GeoPoint[],
  yaw: number,
  pitch: number,
): string {
  let path = ''
  let drawing = false
  for (const point of points) {
    const projected = projectGeo(point, yaw, pitch)
    if (!projected.visible) {
      drawing = false
      continue
    }
    path += drawing ? ` L ${projected.x} ${projected.y}` : ` M ${projected.x} ${projected.y}`
    drawing = true
  }
  return path
}

export const SURFACE_CRATERS: { lat: number; lon: number; r: number; fill: string }[] = [
  { lat: 18, lon: -28, r: 26, fill: '#c9a078' },
  { lat: -22, lon: 12, r: 34, fill: '#d4b48a' },
  { lat: -40, lon: -10, r: 18, fill: '#b8956c' },
  { lat: 8, lon: 40, r: 22, fill: '#c9a078' },
  { lat: 32, lon: 70, r: 16, fill: '#8fd17a' },
  { lat: -12, lon: 110, r: 24, fill: '#9a7ab8' },
  { lat: 14, lon: 170, r: 28, fill: '#9a7ab8' },
  { lat: -30, lon: -140, r: 20, fill: '#b8956c' },
  { lat: 42, lon: -80, r: 18, fill: '#8fd17a' },
  { lat: -8, lon: -50, r: 14, fill: '#d4b48a' },
  { lat: 6, lon: 155, r: 20, fill: '#9a7ab8' },
  { lat: 50, lon: 20, r: 15, fill: '#8fd17a' },
]
