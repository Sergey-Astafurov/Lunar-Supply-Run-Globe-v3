<script setup lang="ts">
import { computed } from 'vue'
import { orderStatusLabel, zoneLabel } from '../game/copy'
import { useGameStore } from '../stores/game'
import type { Order } from '../game/types'

const store = useGameStore()

const activeOrders = computed(() =>
  store.orders.filter((order) => order.status === 'open' || order.status === 'claimed'),
)
const deliveredOrders = computed(() => store.orders.filter((order) => order.status === 'delivered'))
const closedOrders = computed(() =>
  store.orders.filter((order) => order.status === 'lost' || order.status === 'expired'),
)

function orderMeta(order: Order): string {
  if (order.status === 'delivered' || order.status === 'lost' || order.status === 'expired') {
    return `${zoneLabel[order.zoneId]} · ${order.weight} кг · ${orderStatusLabel[order.status]}`
  }
  return `${zoneLabel[order.zoneId]} · ${order.weight} кг · ${order.reward} кр. · срок ${order.urgency} д. · риск ${Math.round(order.baseRisk * 100)}%`
}
</script>

<template>
  <section class="panel">
    <h2>Заказы</h2>
    <p v-if="!activeOrders.length" class="muted empty">Активных заказов нет.</p>
    <button
      v-for="order in activeOrders"
      :key="order.id"
      class="card"
      :class="{ selected: store.selectedOrder?.id === order.id }"
      type="button"
      @click="store.selectOrder(order.id, { easeCamera: true })"
    >
      <div class="row">
        <strong>{{ order.title }}</strong>
        <span v-if="order.impossible" class="badge danger">неподъёмный</span>
        <span v-if="!store.isVisible(order)" class="badge">на той стороне</span>
        <span class="badge">{{ orderStatusLabel[order.status] }}</span>
      </div>
      <p class="muted">{{ orderMeta(order) }}</p>
    </button>

    <details v-if="deliveredOrders.length" class="folder">
      <summary>Доставленные · {{ deliveredOrders.length }}</summary>
      <button
        v-for="order in deliveredOrders"
        :key="order.id"
        class="card dead"
        type="button"
        @click="store.selectOrder(order.id, { easeCamera: true })"
      >
        <div class="row">
          <strong>{{ order.title }}</strong>
          <span class="badge ok">доставлен</span>
        </div>
        <p class="muted">{{ orderMeta(order) }}</p>
      </button>
    </details>

    <details v-if="closedOrders.length" class="folder">
      <summary>Снятые · {{ closedOrders.length }}</summary>
      <button
        v-for="order in closedOrders"
        :key="order.id"
        class="card dead"
        type="button"
        @click="store.selectOrder(order.id, { easeCamera: true })"
      >
        <div class="row">
          <strong>{{ order.title }}</strong>
          <span class="badge">{{ orderStatusLabel[order.status] }}</span>
        </div>
        <p class="muted">{{ orderMeta(order) }}</p>
      </button>
    </details>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

h2 {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

.empty {
  margin: 0;
  font-size: 12px;
}

.row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

p {
  margin: 6px 0 0;
  font-size: 12px;
}

.card {
  overflow: hidden;
  flex-shrink: 0;
}

.folder {
  margin-top: 4px;
  border-top: 1px solid var(--line);
  padding-top: 8px;
}

.folder summary {
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
  list-style: none;
  display: flex;
  align-items: center;
  gap: 6px;
  user-select: none;
}

.folder summary::-webkit-details-marker {
  display: none;
}

.folder summary::before {
  content: '▸';
  font-size: 11px;
}

.folder[open] summary::before {
  content: '▾';
}

.folder .card {
  margin-top: 8px;
}

.badge.ok {
  color: var(--ok);
}
</style>
