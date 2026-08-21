import type { DispatchReason, OrderStatus, RoverStatus, ZoneId } from './types'

export const zoneLabel: Record<ZoneId, string> = {
  mare: 'Море Спокойствия',
  craters: 'Поле кратеров',
  highlands: 'Нагорье',
  darkside: 'Тёмная сторона',
}

export const roverStatusLabel: Record<RoverStatus, string> = {
  idle: 'на базе',
  enroute: 'в рейсе',
  charging: 'зарядка',
  lost: 'потерян',
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  open: 'открыт',
  claimed: 'в рейсе',
  delivered: 'доставлен',
  lost: 'сорван',
  expired: 'срок сгорел',
}

export function reasonText(
  reason: DispatchReason,
  ctx: { weight: number; capacity: number; batteryCost: number; battery: number; roverName: string },
): string {
  switch (reason) {
    case 'overweight':
      return `${ctx.roverName}: не влезает в кузов (${ctx.weight} кг > ${ctx.capacity} кг)`
    case 'battery':
      return `${ctx.roverName}: не хватает батареи (нужно ${ctx.batteryCost} ед., есть ${ctx.battery})`
    case 'busy':
      return `${ctx.roverName}: ровер занят`
    case 'closed':
      return 'Заказ закрыт'
    case 'ended':
      return 'Смена уже завершена'
    case 'afterHours':
      return 'Смена до 22:00. Закройте день, чтобы начать новую.'
  }
}

export function formatClock(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes))
  const hours = Math.floor(total / 60) % 24
  const mins = total % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`
}
