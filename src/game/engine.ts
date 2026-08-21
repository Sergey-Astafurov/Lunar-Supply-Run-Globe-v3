import { angularDistanceRad, isGeo, mapDistance, slerpGeo } from './globe'
import { BASE_GEO, MOON_RADIUS, zoneById } from './map'
import {
  CHARGE_PER_DAY,
  createSeedSnapshot,
  EXPIRE_RATING_HIT,
  extraOrderForDay,
  FAIL_RATING_HIT,
  MAX_DAY,
  MIN_RATING,
  SHIFT_END_MINUTES,
  SHIFT_START_MINUTES,
  SUCCESS_RATING_GAIN,
} from './seed'
import type {
  Delivery,
  DispatchGate,
  DispatchReason,
  GameEvent,
  GameMeta,
  GameSnapshot,
  GeoPoint,
  Order,
  Rng,
  Rover,
  RoverRoute,
  RouteEstimate,
} from './types'

export { MAX_DAY, MIN_RATING, SHIFT_END_MINUTES, SHIFT_START_MINUTES }

export const MS_PER_UNIT = 90
export const MIN_DURATION_MS = 2200
export const MAX_DURATION_MS = 8000
export const GAME_MINUTES_PER_MS = 0.03

export function isAfterHours(minutes: number | undefined): boolean {
  return (minutes ?? SHIFT_START_MINUTES) >= SHIFT_END_MINUTES
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function cloneSnapshot(snapshot: GameSnapshot): GameSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as GameSnapshot
}

export function routeDurationMs(distance: number, speedMult: number): number {
  return clamp(Math.round(distance * speedMult * MS_PER_UNIT), MIN_DURATION_MS, MAX_DURATION_MS)
}

export function estimateRoute(rover: Rover, order: Order): RouteEstimate {
  const roverZone = zoneById('mare')
  const orderZone = zoneById(order.zoneId)
  const speedMult = Math.max(roverZone.speedMult, orderZone.speedMult)
  const zoneRiskAdd = Math.max(roverZone.riskAdd, orderZone.riskAdd)
  const from: GeoPoint = { lat: rover.lat, lon: rover.lon }
  const via: GeoPoint = { lat: order.lat, lon: order.lon }
  const legOut = mapDistance(from, via)
  const legHome = mapDistance(via, BASE_GEO)
  const distance = legOut + legHome
  const cargoFactor = 1 + (order.weight / rover.capacity) * 0.75
  const batteryCost = Math.ceil(distance * 0.38 * speedMult * cargoFactor)
  const risk = clamp(order.baseRisk + zoneRiskAdd + (order.weight / rover.capacity) * 0.2, 0.05, 0.9)
  const pixelDistance = (angularDistanceRad(from, via) + angularDistanceRad(via, BASE_GEO)) * MOON_RADIUS

  return {
    distance,
    pixelDistance,
    speedMult,
    cargoFactor,
    batteryCost,
    risk,
    roverZoneId: roverZone.id,
    orderZoneId: order.zoneId,
    durationMs: routeDurationMs(distance, speedMult),
  }
}

export function canDispatch(
  rover: Rover,
  order: Order,
  estimate: RouteEstimate,
  meta: GameMeta,
): DispatchGate {
  const reasons: DispatchReason[] = []
  if (meta.status !== 'playing') reasons.push('ended')
  if (isAfterHours(meta.minutes)) reasons.push('afterHours')
  if (rover.status !== 'idle') reasons.push('busy')
  if (order.status !== 'open') reasons.push('closed')
  if (order.weight > rover.capacity) reasons.push('overweight')
  if (estimate.batteryCost > rover.battery) reasons.push('battery')
  return { ok: reasons.length === 0, reasons }
}

export function checkVictory(meta: GameMeta): GameMeta {
  if (meta.status !== 'playing') return meta
  if (meta.rating < MIN_RATING) {
    return { ...meta, status: 'lost' }
  }
  if (meta.day > MAX_DAY) {
    return { ...meta, status: 'won' }
  }
  return meta
}

function findRover(snapshot: GameSnapshot, roverId: string): Rover {
  const rover = snapshot.rovers.find((item) => item.id === roverId)
  if (!rover) throw new Error(`Rover not found: ${roverId}`)
  return rover
}

function findOrder(snapshot: GameSnapshot, orderId: string): Order {
  const order = snapshot.orders.find((item) => item.id === orderId)
  if (!order) throw new Error(`Order not found: ${orderId}`)
  return order
}

export function geoOnRoute(route: RoverRoute): GeoPoint {
  const u = clamp(route.elapsedMs / Math.max(1, route.durationMs), 0, 1)
  const arcOut = angularDistanceRad(route.from, route.via)
  const arcHome = angularDistanceRad(route.via, route.to)
  const total = Math.max(arcOut + arcHome, 1e-6)
  const s = u * total
  if (s <= arcOut) {
    return slerpGeo(route.from, route.via, arcOut === 0 ? 1 : s / arcOut)
  }
  return slerpGeo(route.via, route.to, arcHome === 0 ? 1 : (s - arcOut) / arcHome)
}

export function hasEnroute(snapshot: GameSnapshot): boolean {
  return snapshot.rovers.some((rover) => rover.status === 'enroute')
}

export function snapshotHasGeo(snapshot: GameSnapshot): boolean {
  return snapshot.rovers.every(isGeo) && snapshot.orders.every(isGeo)
}

export function beginRoute(
  snapshot: GameSnapshot,
  roverId: string,
  orderId: string,
): {
  ok: boolean
  reasons: DispatchReason[]
  snapshot: GameSnapshot
} {
  const next = cloneSnapshot(snapshot)
  const rover = findRover(next, roverId)
  const order = findOrder(next, orderId)
  const estimate = estimateRoute(rover, order)
  const gate = canDispatch(rover, order, estimate, next.meta)
  if (!gate.ok) {
    return { ok: false, reasons: gate.reasons, snapshot }
  }

  rover.status = 'enroute'
  rover.route = {
    orderId: order.id,
    from: { lat: rover.lat, lon: rover.lon },
    via: { lat: order.lat, lon: order.lon },
    to: { lat: BASE_GEO.lat, lon: BASE_GEO.lon },
    elapsedMs: 0,
    durationMs: estimate.durationMs,
    batteryCost: estimate.batteryCost,
    risk: estimate.risk,
  }
  order.status = 'claimed'
  return { ok: true, reasons: [], snapshot: next }
}

export function advanceRoutes(
  snapshot: GameSnapshot,
  dtMs: number,
): { snapshot: GameSnapshot; arrived: string[] } {
  const next = cloneSnapshot(snapshot)
  const arrived: string[] = []
  const step = Math.max(0, dtMs)

  for (const rover of next.rovers) {
    if (rover.status !== 'enroute' || !rover.route) continue
    rover.route.elapsedMs = Math.min(rover.route.durationMs, rover.route.elapsedMs + step)
    const pos = geoOnRoute(rover.route)
    rover.lat = pos.lat
    rover.lon = pos.lon
    if (rover.route.elapsedMs >= rover.route.durationMs) {
      arrived.push(rover.id)
    }
  }

  if (next.meta.status === 'playing') {
    const current = typeof next.meta.minutes === 'number' ? next.meta.minutes : SHIFT_START_MINUTES
    next.meta.minutes = Math.min(SHIFT_END_MINUTES, current + step * GAME_MINUTES_PER_MS)
  }

  return { snapshot: next, arrived }
}

export function settleArrival(
  snapshot: GameSnapshot,
  roverId: string,
  rng: Rng,
): {
  ok: boolean
  reasons: DispatchReason[]
  snapshot: GameSnapshot
  delivery?: Delivery
  event?: GameEvent
} {
  const next = cloneSnapshot(snapshot)
  const rover = findRover(next, roverId)
  if (rover.status !== 'enroute' || !rover.route) {
    return { ok: false, reasons: ['busy'], snapshot }
  }

  const order = findOrder(next, rover.route.orderId)
  if (order.status !== 'claimed') {
    return { ok: false, reasons: ['closed'], snapshot }
  }

  const batteryCost = rover.route.batteryCost
  const risk = rover.route.risk
  const success = rng() >= risk
  const deliveryId = `del-${next.deliveries.length + 1}`
  const eventId = `evt-del-${next.events.length + 1}`

  rover.route = undefined
  rover.status = 'idle'
  rover.lat = BASE_GEO.lat
  rover.lon = BASE_GEO.lon

  if (success) {
    const urgencyBonus = order.urgency >= 2 ? 40 * order.urgency : 0
    const creditsDelta = order.reward + urgencyBonus
    rover.battery = Math.max(0, rover.battery - batteryCost)
    order.status = 'delivered'
    next.meta.credits += creditsDelta
    next.meta.rating = clamp(next.meta.rating + SUCCESS_RATING_GAIN, 0, 100)
    const delivery: Delivery = {
      id: deliveryId,
      day: next.meta.day,
      roverId,
      orderId: order.id,
      outcome: 'success',
      batterySpent: batteryCost,
      creditsDelta,
      ratingDelta: SUCCESS_RATING_GAIN,
      risk,
    }
    const event: GameEvent = {
      id: eventId,
      day: next.meta.day,
      type: 'success',
      message: `${rover.name} доставил «${order.title}». +${creditsDelta} кр., батарея −${batteryCost}.`,
    }
    next.deliveries.push(delivery)
    next.events.unshift(event)
    next.meta = checkVictory(next.meta)
    return { ok: true, reasons: [], snapshot: next, delivery, event }
  }

  const batterySpent = Math.ceil(batteryCost * 0.7)
  rover.battery = Math.max(0, rover.battery - batterySpent)
  order.status = 'lost'
  next.meta.rating = clamp(next.meta.rating - FAIL_RATING_HIT, 0, 100)
  const delivery: Delivery = {
    id: deliveryId,
    day: next.meta.day,
    roverId,
    orderId: order.id,
    outcome: 'failed',
    batterySpent,
    creditsDelta: 0,
    ratingDelta: -FAIL_RATING_HIT,
    risk,
  }
  const event: GameEvent = {
    id: eventId,
    day: next.meta.day,
    type: 'fail',
    message: `${rover.name} сорвал рейс «${order.title}». Груз потерян, рейтинг −${FAIL_RATING_HIT}, батарея −${batterySpent}.`,
  }
  next.deliveries.push(delivery)
  next.events.unshift(event)
  next.meta = checkVictory(next.meta)
  if (next.meta.status === 'lost') {
    next.events.unshift({
      id: `evt-lost-${next.events.length + 1}`,
      day: next.meta.day,
      type: 'lost',
      message: 'База потеряла доверие: рейтинг упал ниже 40.',
    })
  }
  return { ok: true, reasons: [], snapshot: next, delivery, event }
}

export function resolveDelivery(
  snapshot: GameSnapshot,
  roverId: string,
  orderId: string,
  rng: Rng,
): {
  ok: boolean
  reasons: DispatchReason[]
  snapshot: GameSnapshot
  delivery?: Delivery
  event?: GameEvent
} {
  const begun = beginRoute(snapshot, roverId, orderId)
  if (!begun.ok) {
    return { ok: false, reasons: begun.reasons, snapshot }
  }
  const { snapshot: arrived } = advanceRoutes(begun.snapshot, Number.MAX_SAFE_INTEGER)
  return settleArrival(arrived, roverId, rng)
}

export function sanitizeSnapshot(snapshot: GameSnapshot, rng: Rng): GameSnapshot {
  if (!snapshotHasGeo(snapshot)) {
    return createSeedSnapshot()
  }

  let next = cloneSnapshot(snapshot)
  if (typeof next.meta.minutes !== 'number' || Number.isNaN(next.meta.minutes)) {
    next.meta.minutes = SHIFT_START_MINUTES
  }
  const inflight = next.rovers.filter((rover) => rover.status === 'enroute' && rover.route).map((rover) => rover.id)
  for (const roverId of inflight) {
    const jumped = advanceRoutes(next, Number.MAX_SAFE_INTEGER)
    next = jumped.snapshot
    const settled = settleArrival(next, roverId, rng)
    if (settled.ok) next = settled.snapshot
  }

  return next
}

export function endDay(snapshot: GameSnapshot): { snapshot: GameSnapshot; events: GameEvent[]; blocked: boolean } {
  const next = cloneSnapshot(snapshot)
  const fresh: GameEvent[] = []
  if (next.meta.status !== 'playing') {
    return { snapshot: next, events: fresh, blocked: false }
  }
  if (hasEnroute(next)) {
    return { snapshot, events: fresh, blocked: true }
  }

  for (const order of next.orders) {
    if (order.status !== 'open') continue
    order.urgency -= 1
    if (order.urgency < 0) {
      order.status = 'expired'
      next.meta.rating = clamp(next.meta.rating - EXPIRE_RATING_HIT, 0, 100)
      const event: GameEvent = {
        id: `evt-exp-${order.id}-${next.meta.day}`,
        day: next.meta.day,
        type: 'expired',
        message: `Срок сгорел: «${order.title}». Рейтинг −${EXPIRE_RATING_HIT}.`,
      }
      fresh.push(event)
    }
  }

  for (const rover of next.rovers) {
    if (rover.status === 'idle') {
      rover.battery = Math.min(rover.maxBattery, rover.battery + CHARGE_PER_DAY)
    }
  }

  next.meta.day += 1
  next.meta.minutes = SHIFT_START_MINUTES

  const extra = extraOrderForDay(next.meta.day)
  if (extra && !next.orders.some((order) => order.id === extra.id) && next.meta.day <= MAX_DAY) {
    next.orders.push(extra)
    fresh.push({
      id: `evt-new-${extra.id}`,
      day: next.meta.day,
      type: 'order',
      message: `Новый заказ: «${extra.title}».`,
    })
  }

  next.meta = checkVictory(next.meta)
  if (next.meta.status === 'lost') {
    fresh.push({
      id: `evt-lost-day-${next.meta.day}`,
      day: next.meta.day,
      type: 'lost',
      message: 'База потеряла доверие: слишком много сорванных сроков.',
    })
  } else if (next.meta.status === 'won') {
    fresh.push({
      id: `evt-won-${next.meta.day}`,
      day: next.meta.day,
      type: 'won',
      message: `Смена закрыта. Кредиты: ${next.meta.credits}. Рейтинг: ${next.meta.rating}.`,
    })
  } else {
    fresh.push({
      id: `evt-dawn-${next.meta.day}`,
      day: next.meta.day,
      type: 'day',
      message: `Лунный день ${next.meta.day} из ${MAX_DAY}. 08:00, простой роверы подзарядились.`,
    })
  }

  for (const event of fresh) {
    next.events.unshift(event)
  }

  return { snapshot: next, events: fresh, blocked: false }
}
