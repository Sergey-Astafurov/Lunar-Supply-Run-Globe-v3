import { describe, expect, it } from 'vitest'
import {
  angularDistanceRad,
  latLonToXyz,
  mapDistance,
  project,
} from '../globe'
import { extraOrderForDay, createSeedSnapshot, SHADOW_CRATE_ID } from '../seed'

describe('globe projection', () => {
  it('places lat 0 lon 0 on the camera axis', () => {
    expect(latLonToXyz(0, 0).z).toBeCloseTo(1, 5)
    expect(latLonToXyz(0, 0).x).toBeCloseTo(0, 5)
    expect(latLonToXyz(0, 0).y).toBeCloseTo(0, 5)
  })

  it('hides the antipode at yaw 0 and shows it at yaw 180', () => {
    expect(project(0, 180, 0, 0).visible).toBe(false)
    expect(project(0, 180, 180, 0).visible).toBe(true)
  })

  it('measures antipodes as a half-turn', () => {
    expect(angularDistanceRad({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeCloseTo(Math.PI, 5)
  })
})

describe('seed on the sphere', () => {
  it('gives every seed and extra order finite lat/lon', () => {
    const snapshot = createSeedSnapshot()
    for (const rover of snapshot.rovers) {
      expect(Number.isFinite(rover.lat)).toBe(true)
      expect(Number.isFinite(rover.lon)).toBe(true)
    }
    for (const order of snapshot.orders) {
      expect(Number.isFinite(order.lat)).toBe(true)
      expect(Number.isFinite(order.lon)).toBe(true)
    }
    for (const day of [2, 3, 4, 5, 6]) {
      const extra = extraOrderForDay(day)
      expect(extra).toBeTruthy()
      expect(Number.isFinite(extra?.lat)).toBe(true)
      expect(Number.isFinite(extra?.lon)).toBe(true)
    }
  })

  it('hides far-side day-1 crates until the globe is turned', () => {
    const snapshot = createSeedSnapshot()
    const mare = snapshot.orders.find((item) => item.id === 'mare-rations')
    const cells = snapshot.orders.find((item) => item.id === 'darkside-cells')
    const crate = snapshot.orders.find((item) => item.id === SHADOW_CRATE_ID)
    expect(project(mare!.lat, mare!.lon, 0, 0).visible).toBe(true)
    expect(project(cells!.lat, cells!.lon, 0, 0).visible).toBe(false)
    expect(project(crate!.lat, crate!.lon, 0, 0).visible).toBe(false)
    expect(project(crate!.lat, crate!.lon, 176, 14).visible).toBe(true)
  })
})

describe('arc distance ignores camera yaw', () => {
  it('keeps the same map distance after a yaw change', () => {
    const a = { lat: -6, lon: -32 }
    const b = { lat: 10, lon: 158 }
    const before = mapDistance(a, b)
    expect(before).toBe(mapDistance(a, b))
    expect(project(a.lat, a.lon, 40, 10).x).not.toBe(project(a.lat, a.lon, 0, 0).x)
    expect(mapDistance(a, b)).toBeCloseTo(before, 8)
  })
})
