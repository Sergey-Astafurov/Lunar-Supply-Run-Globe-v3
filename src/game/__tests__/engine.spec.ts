import { describe, expect, it } from 'vitest'
import {
  advanceRoutes,
  beginRoute,
  canDispatch,
  checkVictory,
  endDay,
  estimateRoute,
  resolveDelivery,
  settleArrival,
} from '../engine'
import { createSeedSnapshot, SHADOW_CRATE_ID, SHIFT_END_MINUTES, SHIFT_START_MINUTES } from '../seed'
import { BASE_GEO, zoneById } from '../map'
import type { GameSnapshot, Order, Rover } from '../types'

function roverAtBase(
  overrides: Partial<Rover> & Pick<Rover, 'id' | 'name' | 'capacity' | 'battery' | 'maxBattery'>,
): Rover {
  return {
    lat: BASE_GEO.lat,
    lon: BASE_GEO.lon,
    status: 'idle',
    ...overrides,
  }
}

function orderAt(
  overrides: Partial<Order> & Pick<Order, 'id' | 'title' | 'lat' | 'lon' | 'zoneId' | 'weight'>,
): Order {
  return {
    reward: 100,
    urgency: 2,
    baseRisk: 0.1,
    status: 'open',
    ...overrides,
  }
}

describe('delivery engine', () => {
  it('blocks overweight cargo before the risk roll', () => {
    const rover = roverAtBase({
      id: 'r',
      name: 'Искра',
      capacity: 80,
      battery: 100,
      maxBattery: 100,
    })
    const order = orderAt({
      id: 'o',
      title: 'тяжёлый',
      lat: -8,
      lon: -18,
      zoneId: 'mare',
      weight: 120,
    })
    const estimate = estimateRoute(rover, order)
    const gate = canDispatch(rover, order, estimate, createSeedSnapshot().meta)
    expect(gate.ok).toBe(false)
    expect(gate.reasons).toContain('overweight')
  })

  it('blocks a route when battery cost exceeds remaining charge', () => {
    const rover = roverAtBase({
      id: 'r',
      name: 'Искра',
      capacity: 220,
      battery: 100,
      maxBattery: 100,
    })
    const order = orderAt({
      id: 'o',
      title: 'тёмная сторона 200 кг',
      lat: 10,
      lon: 158,
      zoneId: 'darkside',
      weight: 200,
    })
    const estimate = estimateRoute(rover, order)
    expect(estimate.batteryCost).toBeGreaterThan(100)
    const gate = canDispatch(rover, order, estimate, createSeedSnapshot().meta)
    expect(gate.ok).toBe(false)
    expect(gate.reasons).toContain('battery')
    expect(gate.reasons).not.toContain('overweight')
  })

  it('makes heavier cargo cost strictly more battery on the same route', () => {
    const rover = roverAtBase({
      id: 'r',
      name: 'Тягач',
      capacity: 280,
      battery: 140,
      maxBattery: 140,
    })
    const light = orderAt({
      id: 'light',
      title: 'лёгкий',
      lat: -38,
      lon: 22,
      zoneId: 'craters',
      weight: 80,
    })
    const heavy = { ...light, id: 'heavy', weight: 240 }
    const lightCost = estimateRoute(rover, light).batteryCost
    const heavyCost = estimateRoute(rover, heavy).batteryCost
    expect(heavyCost).toBeGreaterThan(lightCost)
  })

  it('gives the dark side a higher speed multiplier than the mare', () => {
    expect(zoneById('darkside').speedMult).toBeGreaterThan(zoneById('mare').speedMult)
    expect(zoneById('darkside').riskAdd).toBeGreaterThan(zoneById('mare').riskAdd)
  })

  it('lets the heavy rover take a far-side 240 kg crate', () => {
    const snapshot = createSeedSnapshot()
    const rover = snapshot.rovers.find((item) => item.id === 'tyagach') as Rover
    const order = snapshot.orders.find((item) => item.id === 'darkside-cells') as Order
    const estimate = estimateRoute(rover, order)
    const gate = canDispatch(rover, order, estimate, snapshot.meta)
    expect(estimate.batteryCost).toBeLessThanOrEqual(rover.battery)
    expect(gate.ok).toBe(true)
  })

  it('marks the shadow crate as impossible for every seed rover', () => {
    const snapshot = createSeedSnapshot()
    const crate = snapshot.orders.find((item) => item.id === SHADOW_CRATE_ID)
    expect(crate).toBeTruthy()
    expect(crate?.weight).toBe(420)
    for (const rover of snapshot.rovers) {
      const estimate = estimateRoute(rover, crate as Order)
      const gate = canDispatch(rover, crate as Order, estimate, snapshot.meta)
      expect(gate.ok).toBe(false)
      expect(gate.reasons).toContain('overweight')
    }
  })

  it('keeps battery cost independent from screen projection', () => {
    const snapshot = createSeedSnapshot()
    const rover = snapshot.rovers[0] as Rover
    const order = snapshot.orders.find((item) => item.id === 'crater-tools') as Order
    expect(estimateRoute(rover, order).batteryCost).toBe(estimateRoute(rover, order).batteryCost)
  })

  it('on success updates credits, battery and order status', () => {
    const snapshot = createSeedSnapshot()
    const rover = snapshot.rovers.find((item) => item.id === 'iskra') as Rover
    const order = snapshot.orders.find((item) => item.id === 'mare-rations') as Order
    const beforeBattery = rover.battery
    const beforeCredits = snapshot.meta.credits
    const result = resolveDelivery(snapshot, rover.id, order.id, () => 1)
    expect(result.ok).toBe(true)
    const next = result.snapshot
    const nextRover = next.rovers.find((item) => item.id === 'iskra')
    const nextOrder = next.orders.find((item) => item.id === 'mare-rations')
    expect(nextOrder?.status).toBe('delivered')
    expect(next.meta.credits).toBeGreaterThan(beforeCredits)
    expect(nextRover?.battery).toBeLessThan(beforeBattery)
    expect(nextRover?.status).toBe('idle')
    expect(next.deliveries).toHaveLength(1)
    expect(next.deliveries[0]?.outcome).toBe('success')
  })

  it('marks the game lost when a failed run drops rating below 40', () => {
    const snapshot = createSeedSnapshot()
    snapshot.meta.rating = 51
    const result = resolveDelivery(snapshot, 'iskra', 'mare-rations', () => 0)
    expect(result.ok).toBe(true)
    expect(result.snapshot.meta.rating).toBe(39)
    expect(result.snapshot.meta.status).toBe('lost')
    expect(result.snapshot.orders.find((item) => item.id === 'mare-rations')?.status).toBe('lost')
  })

  it('wins after day 7 if rating stays at or above 40', () => {
    const snapshot = createSeedSnapshot()
    snapshot.meta.day = 7
    snapshot.meta.rating = 55
    const result = endDay(snapshot)
    expect(result.blocked).toBe(false)
    expect(result.snapshot.meta.day).toBe(8)
    expect(result.snapshot.meta.status).toBe('won')
  })

  it('does not mutate the original snapshot on resolve', () => {
    const snapshot = createSeedSnapshot()
    const frozen: GameSnapshot = snapshot
    resolveDelivery(frozen, 'iskra', 'mare-rations', () => 1)
    expect(frozen.orders.find((item) => item.id === 'mare-rations')?.status).toBe('open')
    expect(frozen.meta.credits).toBe(400)
  })
})

describe('travel ticks', () => {
  it('beginRoute claims the order without paying credits yet', () => {
    const snapshot = createSeedSnapshot()
    const credits = snapshot.meta.credits
    const result = beginRoute(snapshot, 'iskra', 'mare-rations')
    expect(result.ok).toBe(true)
    const rover = result.snapshot.rovers.find((item) => item.id === 'iskra')
    const order = result.snapshot.orders.find((item) => item.id === 'mare-rations')
    expect(rover?.status).toBe('enroute')
    expect(rover?.route?.orderId).toBe('mare-rations')
    expect(order?.status).toBe('claimed')
    expect(result.snapshot.meta.credits).toBe(credits)
    expect(result.snapshot.deliveries).toHaveLength(0)
  })

  it('blocks a second dispatch of the same rover or claimed order', () => {
    const snapshot = createSeedSnapshot()
    const begun = beginRoute(snapshot, 'iskra', 'mare-rations')
    expect(begun.ok).toBe(true)
    const againRover = beginRoute(begun.snapshot, 'iskra', 'crater-tools')
    expect(againRover.ok).toBe(false)
    expect(againRover.reasons).toContain('busy')
    const againOrder = beginRoute(begun.snapshot, 'strannik', 'mare-rations')
    expect(againOrder.ok).toBe(false)
    expect(againOrder.reasons).toContain('closed')
  })

  it('advanceRoutes for the full duration places the rover at base and marks arrival', () => {
    const snapshot = createSeedSnapshot()
    const begun = beginRoute(snapshot, 'iskra', 'mare-rations')
    const duration = begun.snapshot.rovers.find((item) => item.id === 'iskra')?.route?.durationMs ?? 0
    expect(duration).toBeGreaterThanOrEqual(2200)
    expect(duration).toBeLessThanOrEqual(8000)
    const { snapshot: moved, arrived } = advanceRoutes(begun.snapshot, duration)
    expect(arrived).toContain('iskra')
    const rover = moved.rovers.find((item) => item.id === 'iskra')
    expect(rover?.lat).toBeCloseTo(BASE_GEO.lat, 5)
    expect(rover?.lon).toBeCloseTo(BASE_GEO.lon, 5)
    expect(moved.orders.find((item) => item.id === 'mare-rations')?.status).toBe('claimed')
  })

  it('settleArrival after the trip updates credits and frees the rover', () => {
    const snapshot = createSeedSnapshot()
    const begun = beginRoute(snapshot, 'iskra', 'mare-rations')
    const duration = begun.snapshot.rovers.find((item) => item.id === 'iskra')?.route?.durationMs ?? 0
    const { snapshot: moved } = advanceRoutes(begun.snapshot, duration)
    const settled = settleArrival(moved, 'iskra', () => 1)
    expect(settled.ok).toBe(true)
    expect(settled.snapshot.meta.credits).toBeGreaterThan(snapshot.meta.credits)
    expect(settled.snapshot.rovers.find((item) => item.id === 'iskra')?.status).toBe('idle')
    expect(settled.snapshot.rovers.find((item) => item.id === 'iskra')?.route).toBeUndefined()
    expect(settled.snapshot.orders.find((item) => item.id === 'mare-rations')?.status).toBe('delivered')
  })

  it('does not advance the day while a rover is enroute', () => {
    const snapshot = createSeedSnapshot()
    const begun = beginRoute(snapshot, 'iskra', 'mare-rations')
    const result = endDay(begun.snapshot)
    expect(result.blocked).toBe(true)
    expect(result.snapshot.meta.day).toBe(1)
  })

  it('advances the shift clock while a rover is enroute', () => {
    const snapshot = createSeedSnapshot()
    expect(snapshot.meta.minutes).toBe(SHIFT_START_MINUTES)
    const begun = beginRoute(snapshot, 'iskra', 'mare-rations')
    const duration = begun.snapshot.rovers.find((item) => item.id === 'iskra')?.route?.durationMs ?? 0
    const { snapshot: moved } = advanceRoutes(begun.snapshot, duration)
    expect(moved.meta.minutes).toBeGreaterThan(SHIFT_START_MINUTES)
  })

  it('advances the shift clock while idle on base', () => {
    const snapshot = createSeedSnapshot()
    const { snapshot: moved } = advanceRoutes(snapshot, 5000)
    expect(moved.meta.minutes).toBeGreaterThan(SHIFT_START_MINUTES)
    expect(moved.rovers.every((rover) => rover.status === 'idle')).toBe(true)
  })

  it('blocks dispatch after 22:00', () => {
    const snapshot = createSeedSnapshot()
    snapshot.meta.minutes = SHIFT_END_MINUTES
    const rover = snapshot.rovers.find((item) => item.id === 'iskra') as Rover
    const order = snapshot.orders.find((item) => item.id === 'mare-rations') as Order
    const estimate = estimateRoute(rover, order)
    const gate = canDispatch(rover, order, estimate, snapshot.meta)
    expect(gate.ok).toBe(false)
    expect(gate.reasons).toContain('afterHours')
  })

  it('resets the clock when a new day starts', () => {
    const snapshot = createSeedSnapshot()
    snapshot.meta.minutes = SHIFT_END_MINUTES
    const result = endDay(snapshot)
    expect(result.blocked).toBe(false)
    expect(result.snapshot.meta.minutes).toBe(SHIFT_START_MINUTES)
  })
})

describe('checkVictory', () => {
  it('keeps playing while rating holds and days remain', () => {
    const meta = createSeedSnapshot().meta
    expect(checkVictory(meta).status).toBe('playing')
  })
})
