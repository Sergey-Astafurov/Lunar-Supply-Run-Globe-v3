<script setup lang="ts">
import type { SidebarTab } from '../game/types'
import { useGameStore } from '../stores/game'
import DispatchBar from './DispatchBar.vue'
import OrderPanel from './OrderPanel.vue'
import RoverPanel from './RoverPanel.vue'
import StoragePanel from './StoragePanel.vue'

const store = useGameStore()

const tabs: { id: SidebarTab; label: string }[] = [
  { id: 'orders', label: 'Заказы' },
  { id: 'rovers', label: 'Роверы' },
  { id: 'run', label: 'Рейс' },
]
</script>

<template>
  <aside class="sidebar">
    <nav class="tabs" aria-label="Панели базы">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="tab"
        type="button"
        :class="{ active: store.sidebarTab === tab.id }"
        @click="store.setSidebarTab(tab.id)"
      >
        {{ tab.label }}
      </button>
    </nav>
    <div class="body">
      <OrderPanel v-if="store.sidebarTab === 'orders'" />
      <RoverPanel v-else-if="store.sidebarTab === 'rovers'" />
      <DispatchBar v-else />
    </div>
    <StoragePanel />
  </aside>
</template>

<style scoped>
.sidebar {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  height: 100%;
  background: var(--surface);
  color: var(--ink);
  border-left: 1px solid var(--line);
}

.tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border-bottom: 1px solid var(--line);
}

.tab {
  border: 0;
  background: transparent;
  color: var(--muted);
  padding: 12px 8px;
  font-weight: 600;
  font-size: 13px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.tab.active {
  color: var(--ink);
  box-shadow: inset 0 -3px 0 var(--gold);
}

.body {
  min-height: 0;
  overflow: auto;
  padding: 12px;
}
</style>
