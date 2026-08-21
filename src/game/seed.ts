import { BASE_GEO } from './map'
import type { GameEvent, GameSnapshot, Order, Rover } from './types'

export const MAX_DAY = 7
export const MIN_RATING = 40
export const START_CREDITS = 400
export const START_RATING = 70
export const CHARGE_PER_DAY = 35
export const EXPIRE_RATING_HIT = 8
export const FAIL_RATING_HIT = 12
export const SUCCESS_RATING_GAIN = 2
export const SHADOW_CRATE_ID = 'shadow-crate'
export const SHIFT_START_MINUTES = 8 * 60
export const SHIFT_END_MINUTES = 22 * 60

function rover(partial: Omit<Rover, 'lat' | 'lon' | 'status'> & Partial<Pick<Rover, 'lat' | 'lon'>>): Rover {
  return {
    lat: BASE_GEO.lat,
    lon: BASE_GEO.lon,
    status: 'idle',
    ...partial,
  }
}

export function createSeedSnapshot(): GameSnapshot {
  const rovers: Rover[] = [
    rover({
      id: 'iskra',
      name: 'Искра',
      battery: 100,
      maxBattery: 100,
      capacity: 80,
    }),
    rover({
      id: 'strannik',
      name: 'Странник',
      lat: BASE_GEO.lat - 2,
      lon: BASE_GEO.lon + 4,
      battery: 120,
      maxBattery: 120,
      capacity: 160,
    }),
    rover({
      id: 'tyagach',
      name: 'Тягач',
      lat: BASE_GEO.lat + 2,
      lon: BASE_GEO.lon + 4,
      battery: 140,
      maxBattery: 140,
      capacity: 280,
    }),
  ]

  const orders: Order[] = [
    {
      id: 'mare-rations',
      title: 'Пайки аванпоста «Тихий»',
      lat: -8,
      lon: -18,
      zoneId: 'mare',
      weight: 36,
      reward: 260,
      urgency: 3,
      baseRisk: 0.08,
      status: 'open',
    },
    {
      id: 'crater-tools',
      title: 'Инструменты в кратер Шиккард',
      lat: -38,
      lon: 22,
      zoneId: 'craters',
      weight: 140,
      reward: 520,
      urgency: 3,
      baseRisk: 0.12,
      status: 'open',
    },
    {
      id: 'highland-meds',
      title: 'Медкапсулы на нагорье',
      lat: 46,
      lon: 8,
      zoneId: 'highlands',
      weight: 72,
      reward: 640,
      urgency: 1,
      baseRisk: 0.14,
      status: 'open',
    },
    {
      id: 'darkside-cells',
      title: 'Батарейные ячейки, восточный гребень',
      lat: 10,
      lon: 158,
      zoneId: 'darkside',
      weight: 240,
      reward: 980,
      urgency: 3,
      baseRisk: 0.2,
      status: 'open',
    },
    {
      id: SHADOW_CRATE_ID,
      title: 'Реакторный контейнер, Теневой кратер',
      lat: 14,
      lon: 176,
      zoneId: 'darkside',
      weight: 420,
      reward: 2200,
      urgency: 4,
      baseRisk: 0.25,
      status: 'open',
      impossible: true,
    },
  ]

  const events: GameEvent[] = [
    {
      id: 'evt-boot',
      day: 1,
      type: 'system',
      message: 'Смена открыта. Аванпост Гелиос ждёт пайки. Рейтинг базы 70, цель — продержаться 7 дней. Смена 08:00–22:00.',
    },
    {
      id: 'evt-shadow',
      day: 1,
      type: 'warning',
      message: 'Теневой кратер: реакторный контейнер 420 кг. Этот груз на обратной стороне — и никто не увезёт, кузов Тягача 280 кг.',
    },
  ]

  return {
    meta: {
      id: 'game',
      day: 1,
      minutes: SHIFT_START_MINUTES,
      credits: START_CREDITS,
      rating: START_RATING,
      status: 'playing',
      selectedOrderId: null,
      selectedRoverId: null,
    },
    rovers,
    orders,
    deliveries: [],
    events,
  }
}

export function extraOrderForDay(day: number): Order | null {
  const extras: Record<number, Order> = {
    2: {
      id: 'day2-water',
      title: 'Лёд из южного кратера',
      lat: -48,
      lon: 95,
      zoneId: 'craters',
      weight: 95,
      reward: 410,
      urgency: 2,
      baseRisk: 0.11,
      status: 'open',
    },
    3: {
      id: 'day3-relay',
      title: 'Реле маяка на нагорье',
      lat: 52,
      lon: -15,
      zoneId: 'highlands',
      weight: 58,
      reward: 540,
      urgency: 2,
      baseRisk: 0.16,
      status: 'open',
    },
    4: {
      id: 'day4-dust',
      title: 'Фильтры от пыльной бури',
      lat: -4,
      lon: 18,
      zoneId: 'mare',
      weight: 44,
      reward: 300,
      urgency: 2,
      baseRisk: 0.09,
      status: 'open',
    },
    5: {
      id: 'day5-edge',
      title: 'Сенсоры у кромки тени',
      lat: 2,
      lon: 128,
      zoneId: 'darkside',
      weight: 170,
      reward: 760,
      urgency: 2,
      baseRisk: 0.18,
      status: 'open',
    },
    6: {
      id: 'day6-spare',
      title: 'Запчасти для Гелиоса',
      lat: -10,
      lon: -48,
      zoneId: 'mare',
      weight: 50,
      reward: 280,
      urgency: 2,
      baseRisk: 0.07,
      status: 'open',
    },
  }
  return extras[day] ?? null
}
