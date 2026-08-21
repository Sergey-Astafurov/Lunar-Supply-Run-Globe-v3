<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CLICK_SLOP_PX,
  projectGeo,
  projectedPathD,
  sampleArc,
  SURFACE_CRATERS,
} from '../game/globe'
import { BASE_GEO, MAP_HEIGHT, MAP_WIDTH, MOON_CENTER, MOON_RADIUS, ZONES, zoneById } from '../game/map'
import { useGameStore } from '../stores/game'
import type { Order, Rover } from '../game/types'

const store = useGameStore()
const svgRef = ref<SVGSVGElement | null>(null)
const grabbing = ref(false)

const STARS = Array.from({ length: 52 }, (_, i) => ({
  cx: (i * 137 + 31) % MAP_WIDTH,
  cy: (i * 89 + 17) % MAP_HEIGHT,
  r: 0.7 + (i % 3) * 0.5,
  o: 0.25 + (i % 4) * 0.12,
}))

const camera = computed(() => ({ yaw: store.yaw, pitch: store.pitch }))

const craters = computed(() =>
  SURFACE_CRATERS.map((crater, index) => {
    const projected = projectGeo(crater, camera.value.yaw, camera.value.pitch)
    return {
      key: index,
      ...projected,
      r: crater.r * (0.35 + 0.65 * Math.max(projected.z, 0)),
      fill: crater.fill,
    }
  })
    .filter((item) => item.visible)
    .sort((a, b) => a.z - b.z),
)

const baseProjected = computed(() => projectGeo(BASE_GEO, camera.value.yaw, camera.value.pitch))

const visibleOrders = computed(() =>
  store.orders
    .filter((order) => order.status === 'open' || order.status === 'claimed')
    .map((order) => ({ order, projected: projectGeo(order, camera.value.yaw, camera.value.pitch) }))
    .filter((item) => item.projected.visible)
    .sort((a, b) => a.projected.z - b.projected.z),
)

const visibleRovers = computed(() =>
  store.rovers
    .map((rover) => ({ rover, projected: projectGeo(rover, camera.value.yaw, camera.value.pitch) }))
    .filter((item) => item.projected.visible)
    .sort((a, b) => a.projected.z - b.projected.z),
)

const previewRoute = computed(() => {
  if (!store.selectedRover || !store.selectedOrder) return ''
  if (store.selectedRover.status === 'enroute') return ''
  const points = [
    ...sampleArc(store.selectedRover, store.selectedOrder),
    ...sampleArc(store.selectedOrder, BASE_GEO).slice(1),
  ]
  return projectedPathD(points, camera.value.yaw, camera.value.pitch)
})

function liveRoute(rover: Rover): string {
  if (!rover.route) return ''
  const points = [
    ...sampleArc(rover.route.from, rover.route.via),
    ...sampleArc(rover.route.via, rover.route.to).slice(1),
  ]
  return projectedPathD(points, camera.value.yaw, camera.value.pitch)
}

function zoneFill(order: Order): string {
  return zoneById(order.zoneId).fill
}

function urgencyStroke(order: Order): string {
  if (order.impossible) return '#ff7a59'
  if (order.status !== 'open' && order.status !== 'claimed') return '#7a6450'
  if (order.urgency <= 1) return '#ff7a59'
  if (order.urgency === 2) return '#ffc14a'
  return '#3d2e22'
}

function svgPoint(event: PointerEvent) {
  const svg = svgRef.value
  if (!svg) return { x: 0, y: 0 }
  const point = svg.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY
  const matrix = svg.getScreenCTM()
  if (!matrix) return { x: 0, y: 0 }
  const local = point.matrixTransform(matrix.inverse())
  return { x: local.x, y: local.y }
}

let dragging = false
let rotated = false
let last = { x: 0, y: 0 }
let origin = { x: 0, y: 0 }

function onPointerDown(event: PointerEvent) {
  const svg = svgRef.value
  if (!svg) return
  svg.setPointerCapture(event.pointerId)
  const point = svgPoint(event)
  dragging = true
  rotated = false
  grabbing.value = true
  last = point
  origin = point
}

function onPointerMove(event: PointerEvent) {
  if (!dragging) return
  const point = svgPoint(event)
  const travel = Math.hypot(point.x - origin.x, point.y - origin.y)
  if (travel >= CLICK_SLOP_PX) rotated = true
  if (rotated) {
    store.dragCamera(point.x - last.x, point.y - last.y)
  }
  last = point
}

function onPointerUp() {
  dragging = false
  grabbing.value = false
  rotated = false
}
</script>

<template>
  <div class="wrap">
    <div class="map-slot">
    <svg
      ref="svgRef"
      class="map"
      :class="{ grabbing }"
      :viewBox="`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`"
      role="img"
      aria-label="Глобус Луны, аванпост Гелиос. Перетащите, чтобы повернуть."
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <defs>
        <radialGradient id="moon" cx="42%" cy="38%" r="62%">
          <stop offset="0%" stop-color="#f3e6c8" />
          <stop offset="48%" stop-color="#e8c99a" />
          <stop offset="100%" stop-color="#c9a078" />
        </radialGradient>
        <radialGradient id="terminator" cx="38%" cy="32%" r="72%">
          <stop offset="0%" stop-color="#1a2744" stop-opacity="0" />
          <stop offset="62%" stop-color="#1a2744" stop-opacity="0.08" />
          <stop offset="100%" stop-color="#1a2744" stop-opacity="0.42" />
        </radialGradient>
        <clipPath id="moonClip">
          <circle :cx="MOON_CENTER.x" :cy="MOON_CENTER.y" :r="MOON_RADIUS" />
        </clipPath>
      </defs>

      <rect width="100%" height="100%" fill="#1a2744" />
      <circle
        v-for="star in STARS"
        :key="`${star.cx}-${star.cy}`"
        :cx="star.cx"
        :cy="star.cy"
        :r="star.r"
        fill="#fff6e8"
        :opacity="star.o"
      />

      <g clip-path="url(#moonClip)">
        <circle :cx="MOON_CENTER.x" :cy="MOON_CENTER.y" :r="MOON_RADIUS" fill="url(#moon)" />
        <ellipse
          v-for="crater in craters"
          :key="crater.key"
          :cx="crater.x"
          :cy="crater.y"
          :rx="crater.r"
          :ry="crater.r * 0.72"
          :fill="crater.fill"
          opacity="0.42"
        />
        <circle :cx="MOON_CENTER.x" :cy="MOON_CENTER.y" :r="MOON_RADIUS" fill="url(#terminator)" />
      </g>

      <circle
        class="hit"
        :cx="MOON_CENTER.x"
        :cy="MOON_CENTER.y"
        :r="MOON_RADIUS"
        fill="transparent"
        @pointerdown="onPointerDown"
      />

      <circle
        :cx="MOON_CENTER.x"
        :cy="MOON_CENTER.y"
        :r="MOON_RADIUS"
        fill="none"
        stroke="#fff6e8"
        stroke-opacity="0.35"
        stroke-width="2"
        pointer-events="none"
      />

      <path v-if="previewRoute" :d="previewRoute" class="route preview" />
      <path
        v-for="item in visibleRovers.filter((entry) => entry.rover.route)"
        :key="`path-${item.rover.id}`"
        :d="liveRoute(item.rover)"
        class="route live"
      />

      <g v-if="baseProjected.visible" class="base" pointer-events="none">
        <circle :cx="baseProjected.x" :cy="baseProjected.y" r="16" fill="#ffc14a" fill-opacity="0.25" stroke="#ffc14a" />
        <rect :x="baseProjected.x - 7" :y="baseProjected.y - 7" width="14" height="14" rx="2" fill="#ffc14a" />
        <text :x="baseProjected.x + 22" :y="baseProjected.y - 10" class="poi">Аванпост Гелиос</text>
      </g>

      <g
        v-for="item in visibleOrders"
        :key="item.order.id"
        class="order"
        @pointerdown.stop
        @click="store.selectOrderOnMap(item.order.id)"
      >
        <rect
          :x="item.projected.x - 8"
          :y="item.projected.y - 8"
          width="16"
          height="16"
          rx="2"
          :fill="zoneFill(item.order)"
          :stroke="store.selectedOrder?.id === item.order.id ? '#2eb8b8' : urgencyStroke(item.order)"
          stroke-width="2"
        />
        <circle
          v-if="item.order.impossible"
          :cx="item.projected.x"
          :cy="item.projected.y"
          r="13"
          fill="none"
          stroke="#ff7a59"
          stroke-dasharray="3 2"
        />
        <text :x="item.projected.x + 12" :y="item.projected.y - 10" class="poi">
          {{ item.order.impossible ? 'неподъёмный · ' : '' }}{{ item.order.weight }} кг
        </text>
      </g>

      <g
        v-for="item in visibleRovers"
        :key="item.rover.id"
        class="rover"
        @pointerdown.stop
        @click="store.selectRover(item.rover.id)"
      >
        <polygon
          :points="`${item.projected.x},${item.projected.y - 11} ${item.projected.x + 10},${item.projected.y + 8} ${item.projected.x - 10},${item.projected.y + 8}`"
          fill="#2eb8b8"
          :stroke="store.selectedRover?.id === item.rover.id ? '#ffc14a' : '#3d2e22'"
          stroke-width="2"
        />
        <text :x="item.projected.x - 10" :y="item.projected.y + 24" class="poi">{{ item.rover.name }}</text>
      </g>
    </svg>

    <p v-if="!store.hintDismissed" class="hint">
      Перетащи Луну — грузы есть на всех сторонах.
      <button class="hint-x" type="button" @click="store.dismissHint()">×</button>
    </p>
    </div>

    <ul class="legend">
      <li v-for="zone in ZONES" :key="zone.id">
        <i :style="{ background: zone.fill }" />
        {{ zone.name }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.wrap {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  min-height: 0;
  height: 100%;
  background: var(--bg-2);
}

.map-slot {
  position: relative;
  min-height: 0;
  min-width: 0;
  height: 100%;
}

.map {
  width: 100%;
  height: 100%;
  min-height: 0;
  display: block;
  touch-action: none;
}

.hit {
  cursor: grab;
}

.map.grabbing .hit {
  cursor: grabbing;
}

.poi {
  fill: #fff6e8;
  font-size: 11px;
  pointer-events: none;
  paint-order: stroke;
  stroke: #1a2744;
  stroke-width: 3px;
}

.route {
  fill: none;
  stroke-width: 2;
  stroke-dasharray: 7 5;
  pointer-events: none;
}

.preview {
  stroke: #7ec8e3;
  opacity: 0.85;
}

.live {
  stroke: #ffc14a;
  opacity: 0.95;
}

.order,
.rover {
  cursor: pointer;
}

.hint {
  position: absolute;
  left: 14px;
  bottom: 14px;
  margin: 0;
  padding: 8px 12px;
  background: var(--surface);
  color: var(--ink);
  border-radius: 8px;
  font-size: 13px;
  display: flex;
  gap: 8px;
  align-items: center;
  box-shadow: 0 4px 16px rgba(26, 39, 68, 0.28);
}

.hint-x {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 18px;
  line-height: 1;
  padding: 0 2px;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin: 0;
  padding: 8px 14px 10px;
  list-style: none;
  font-size: 12px;
  color: var(--cream);
  background: var(--bg-2);
}

.legend i {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: -1px;
}
</style>
