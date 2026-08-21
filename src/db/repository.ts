import { createSeedSnapshot } from '../game/seed'
import type { GameSnapshot } from '../game/types'
import { db } from './database'

export async function loadGame(): Promise<GameSnapshot | null> {
  const meta = await db.meta.get('game')
  if (!meta) return null
  const [rovers, orders, deliveries, events] = await Promise.all([
    db.rovers.toArray(),
    db.orders.toArray(),
    db.deliveries.toArray(),
    db.events.toArray(),
  ])
  events.sort((a, b) => {
    if (a.day !== b.day) return b.day - a.day
    return b.id.localeCompare(a.id)
  })
  return { meta, rovers, orders, deliveries, events }
}

export async function saveSnapshot(snapshot: GameSnapshot): Promise<void> {
  await db.transaction('rw', db.meta, db.rovers, db.orders, db.deliveries, db.events, async () => {
    await db.meta.put(snapshot.meta)
    await db.rovers.clear()
    await db.rovers.bulkAdd(snapshot.rovers)
    await db.orders.clear()
    await db.orders.bulkAdd(snapshot.orders)
    await db.deliveries.clear()
    await db.deliveries.bulkAdd(snapshot.deliveries)
    await db.events.clear()
    await db.events.bulkAdd(snapshot.events)
  })
}

export async function loadOrSeed(): Promise<GameSnapshot> {
  const existing = await loadGame()
  if (existing) return existing
  const seed = createSeedSnapshot()
  await saveSnapshot(seed)
  return seed
}

export async function resetGame(): Promise<GameSnapshot> {
  await db.delete()
  await db.open()
  const seed = createSeedSnapshot()
  await saveSnapshot(seed)
  return seed
}

export async function countTables(): Promise<{
  meta: number
  rovers: number
  orders: number
  deliveries: number
  events: number
}> {
  const [meta, rovers, orders, deliveries, events] = await Promise.all([
    db.meta.count(),
    db.rovers.count(),
    db.orders.count(),
    db.deliveries.count(),
    db.events.count(),
  ])
  return { meta, rovers, orders, deliveries, events }
}
