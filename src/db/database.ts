import Dexie, { type EntityTable } from 'dexie'
import type { Delivery, GameEvent, GameMeta, Order, Rover } from '../game/types'

export class LunarDatabase extends Dexie {
  meta!: EntityTable<GameMeta, 'id'>
  rovers!: EntityTable<Rover, 'id'>
  orders!: EntityTable<Order, 'id'>
  deliveries!: EntityTable<Delivery, 'id'>
  events!: EntityTable<GameEvent, 'id'>

  constructor() {
    super('lunar-supply-run')
    this.version(1).stores({
      techCheck: '++id, label',
    })
    this.version(2).stores({
      techCheck: null,
      meta: 'id',
      rovers: 'id',
      orders: 'id',
      deliveries: 'id',
      events: 'id, day',
    })
  }
}

export const db = new LunarDatabase()
