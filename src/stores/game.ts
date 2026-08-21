import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { countTables, loadGame, loadOrSeed, resetGame, saveSnapshot } from '../db/repository'
import {
  advanceRoutes,
  beginRoute,
  canDispatch,
  cloneSnapshot,
  endDay,
  estimateRoute,
  hasEnroute,
  sanitizeSnapshot,
  settleArrival,
  SHIFT_END_MINUTES,
  SHIFT_START_MINUTES,
} from '../game/engine'
import {
  applyDrag,
  CAMERA_EASE_MS,
  lookAt,
  projectGeo,
  shortestDeg,
} from '../game/globe'
import { createSeedSnapshot } from '../game/seed'
import type { DispatchReason, GameSnapshot, GeoPoint, Order, Rover, RouteEstimate, SidebarTab, UiPhase } from '../game/types'

const SPLASH_MS = 1200
const HINT_KEY = 'lsr-globe-hint'

function hintWasDismissed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === '1'
  } catch {
    return false
  }
}

export const useGameStore = defineStore('game', () => {
  const snapshot = ref<GameSnapshot | null>(createSeedSnapshot())
  const loading = ref(false)
  const bootError = ref<string | null>(null)
  const flash = ref<string | null>(null)
  const storage = ref({ meta: 0, rovers: 0, orders: 0, deliveries: 0, events: 0 })
  const uiPhase = ref<UiPhase>('boot')
  const sidebarTab = ref<SidebarTab>('orders')
  const logOpen = ref(false)
  const hasSave = ref(false)
  const yaw = ref(0)
  const pitch = ref(0)
  const hintDismissed = ref(hintWasDismissed())

  let rafId = 0
  let lastTick = 0
  let easeRaf = 0

  const meta = computed(() => snapshot.value?.meta ?? null)
  const rovers = computed(() => snapshot.value?.rovers ?? [])
  const orders = computed(() => snapshot.value?.orders ?? [])
  const events = computed(() => snapshot.value?.events ?? [])
  const openOrders = computed(() => orders.value.filter((order) => order.status === 'open'))
  const busy = computed(() => (snapshot.value ? hasEnroute(snapshot.value) : false))

  function isVisible(geo: GeoPoint): boolean {
    return projectGeo(geo, yaw.value, pitch.value).visible
  }

  const selectedOrder = computed<Order | null>(() => {
    const id = snapshot.value?.meta.selectedOrderId
    if (!id) return null
    return orders.value.find((order) => order.id === id) ?? null
  })

  const selectedRover = computed<Rover | null>(() => {
    const id = snapshot.value?.meta.selectedRoverId
    if (!id) return null
    return rovers.value.find((rover) => rover.id === id) ?? null
  })

  const estimate = computed<RouteEstimate | null>(() => {
    if (!selectedRover.value || !selectedOrder.value) return null
    return estimateRoute(selectedRover.value, selectedOrder.value)
  })

  const gate = computed(() => {
    if (!snapshot.value || !selectedRover.value || !selectedOrder.value || !estimate.value) {
      return { ok: false, reasons: [] as DispatchReason[] }
    }
    return canDispatch(selectedRover.value, selectedOrder.value, estimate.value, snapshot.value.meta)
  })

  async function remember(next: GameSnapshot) {
    snapshot.value = next
    try {
      await saveSnapshot(next)
      storage.value = await countTables()
    } catch {
      /* keep RAM snapshot if IndexedDB is unavailable */
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    lastTick = 0
  }

  function clockNeedsTick(snap: GameSnapshot): boolean {
    if (uiPhase.value !== 'game' || snap.meta.status !== 'playing') return false
    if (hasEnroute(snap)) return true
    const minutes = typeof snap.meta.minutes === 'number' ? snap.meta.minutes : 0
    return minutes < SHIFT_END_MINUTES
  }

  function tick(now: number) {
    if (!snapshot.value || !clockNeedsTick(snapshot.value)) {
      stopLoop()
      return
    }
    const beforeMinutes =
      typeof snapshot.value.meta.minutes === 'number' ? snapshot.value.meta.minutes : SHIFT_START_MINUTES
    const dt = lastTick ? Math.min(100, now - lastTick) : 16
    lastTick = now
    const stepped = advanceRoutes(snapshot.value, dt)
    let next = stepped.snapshot
    for (const roverId of stepped.arrived) {
      const settled = settleArrival(next, roverId, Math.random)
      if (!settled.ok) continue
      next = settled.snapshot
      flash.value = settled.event?.message ?? null
    }
    const hitCurfew = beforeMinutes < SHIFT_END_MINUTES && next.meta.minutes >= SHIFT_END_MINUTES
    if (hitCurfew) {
      flash.value = '22:00 — смена закрыта для новых рейсов. Нажмите «Следующий день».'
    }
    snapshot.value = next
    if (stepped.arrived.length || hitCurfew) {
      void remember(next)
    }
    if (clockNeedsTick(next)) {
      rafId = requestAnimationFrame(tick)
    } else {
      stopLoop()
    }
  }

  function ensureLoop() {
    if (rafId) return
    if (!snapshot.value || !clockNeedsTick(snapshot.value)) return
    lastTick = 0
    rafId = requestAnimationFrame(tick)
  }

  async function hydrate() {
    snapshot.value = createSeedSnapshot()
    loading.value = false
    bootError.value = null
    hasSave.value = false
    uiPhase.value = 'boot'
    window.setTimeout(() => {
      if (uiPhase.value === 'boot') uiPhase.value = 'title'
    }, SPLASH_MS)

    try {
      const existing = await Promise.race([
        loadGame(),
        new Promise<null>((_, reject) => {
          window.setTimeout(() => reject(new Error('IndexedDB timeout')), 2500)
        }),
      ])
      if (existing) {
        snapshot.value = sanitizeSnapshot(existing, Math.random)
        hasSave.value = existing.meta.status === 'playing'
        storage.value = await countTables()
        try {
          await saveSnapshot(snapshot.value)
        } catch {
          /* ignore */
        }
        return
      }
      const loaded = await loadOrSeed()
      snapshot.value = sanitizeSnapshot(loaded, Math.random)
      storage.value = await countTables()
    } catch (error) {
      bootError.value = error instanceof Error ? error.message : 'IndexedDB недоступна, игра идёт в памяти'
      try {
        if (snapshot.value) {
          await saveSnapshot(snapshot.value)
          storage.value = await countTables()
          bootError.value = null
        }
      } catch {
        /* keep in-memory seed */
      }
    }
  }

  async function selectOrder(orderId: string, options?: { easeCamera?: boolean }) {
    if (!snapshot.value || snapshot.value.meta.status !== 'playing') return
    const next = cloneSnapshot(snapshot.value)
    next.meta.selectedOrderId = orderId
    const order = next.orders.find((item) => item.id === orderId)
    const rover = next.rovers.find((item) => item.id === next.meta.selectedRoverId)
    if (order && rover) {
      const preview = estimateRoute(rover, order)
      const check = canDispatch(rover, order, preview, next.meta)
      const mismatch = check.reasons.some(
        (reason) => reason === 'overweight' || reason === 'battery' || reason === 'busy',
      )
      if (mismatch) next.meta.selectedRoverId = null
    }
    await remember(next)
    sidebarTab.value = 'run'
    if (options?.easeCamera && order) easeCameraTo(order)
  }

  function selectOrderOnMap(orderId: string) {
    void selectOrder(orderId)
  }

  async function selectRover(roverId: string) {
    if (!snapshot.value || snapshot.value.meta.status !== 'playing') return
    const next = cloneSnapshot(snapshot.value)
    next.meta.selectedRoverId = roverId
    await remember(next)
    sidebarTab.value = 'run'
  }

  async function dispatchSelected() {
    if (!snapshot.value || !selectedRover.value || !selectedOrder.value) return
    const result = beginRoute(snapshot.value, selectedRover.value.id, selectedOrder.value.id)
    if (!result.ok) {
      flash.value = 'Рейс не стартовал. Выберите другой ровер или закройте день после 22:00.'
      return
    }
    flash.value = `${selectedRover.value.name} вышел на маршрут.`
    await remember(result.snapshot)
    ensureLoop()
  }

  async function advanceDay() {
    if (!snapshot.value) return
    const result = endDay(snapshot.value)
    if (result.blocked) {
      flash.value = 'Ровер ещё в пути. Дождитесь возвращения на Гелиос.'
      return
    }
    flash.value = result.events[0]?.message ?? null
    await remember(result.snapshot)
    ensureLoop()
  }

  async function newShift() {
    stopLoop()
    flash.value = 'Новая смена. Сейв IndexedDB сброшен.'
    logOpen.value = false
    sidebarTab.value = 'orders'
    try {
      const next = await resetGame()
      snapshot.value = next
      storage.value = await countTables()
    } catch {
      snapshot.value = createSeedSnapshot()
    }
    hasSave.value = false
    yaw.value = 0
    pitch.value = 0
  }

  function startShift() {
    void newShift().then(() => {
      uiPhase.value = 'game'
      ensureLoop()
    })
  }

  function continueShift() {
    uiPhase.value = 'game'
    ensureLoop()
  }

  function backToTitle() {
    stopLoop()
    logOpen.value = false
    uiPhase.value = 'title'
    void newShift()
  }

  function toggleLog() {
    logOpen.value = !logOpen.value
  }

  function setSidebarTab(tab: SidebarTab) {
    sidebarTab.value = tab
  }

  function closeLog() {
    logOpen.value = false
  }

  function dismissHint() {
    hintDismissed.value = true
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  function dragCamera(dx: number, dy: number) {
    const next = applyDrag(yaw.value, pitch.value, dx, dy)
    yaw.value = next.yaw
    pitch.value = next.pitch
    dismissHint()
  }

  function easeCameraTo(geo: GeoPoint) {
    if (easeRaf) cancelAnimationFrame(easeRaf)
    const target = lookAt(geo)
    const reduce =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      yaw.value = target.yaw
      pitch.value = target.pitch
      return
    }
    const startYaw = yaw.value
    const startPitch = pitch.value
    const deltaYaw = shortestDeg(startYaw, target.yaw)
    const deltaPitch = target.pitch - startPitch
    const started = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / CAMERA_EASE_MS)
      const u = 1 - (1 - t) * (1 - t)
      yaw.value = startYaw + deltaYaw * u
      pitch.value = startPitch + deltaPitch * u
      if (t < 1) easeRaf = requestAnimationFrame(step)
      else easeRaf = 0
    }
    easeRaf = requestAnimationFrame(step)
  }

  return {
    snapshot,
    loading,
    bootError,
    flash,
    storage,
    uiPhase,
    sidebarTab,
    logOpen,
    hasSave,
    yaw,
    pitch,
    hintDismissed,
    meta,
    rovers,
    orders,
    events,
    openOrders,
    busy,
    selectedOrder,
    selectedRover,
    estimate,
    gate,
    hydrate,
    selectOrder,
    selectOrderOnMap,
    isVisible,
    dragCamera,
    dismissHint,
    selectRover,
    dispatchSelected,
    advanceDay,
    newShift,
    startShift,
    continueShift,
    backToTitle,
    toggleLog,
    setSidebarTab,
    closeLog,
  }
})
