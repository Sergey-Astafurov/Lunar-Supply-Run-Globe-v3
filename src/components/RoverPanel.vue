<script setup lang="ts">
import { roverStatusLabel } from '../game/copy'
import { useGameStore } from '../stores/game'

const store = useGameStore()

function batteryPct(used: number, max: number): number {
  return Math.round((used / max) * 100)
}
</script>

<template>
  <section class="panel">
    <h2>Роверы</h2>
    <button
      v-for="rover in store.rovers"
      :key="rover.id"
      class="card"
      :class="{ selected: store.selectedRover?.id === rover.id }"
      type="button"
      @click="store.selectRover(rover.id)"
    >
      <div class="row">
        <strong>{{ rover.name }}</strong>
        <span class="muted">{{ roverStatusLabel[rover.status] }}</span>
      </div>
      <p>Кузов {{ rover.capacity }} кг · батарея {{ rover.battery }}/{{ rover.maxBattery }}</p>
      <div class="bar" :class="{ low: batteryPct(rover.battery, rover.maxBattery) < 30 }">
        <span :style="{ width: batteryPct(rover.battery, rover.maxBattery) + '%' }" />
      </div>
    </button>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

h2 {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

.row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

p {
  margin: 6px 0;
  font-size: 12px;
}
</style>
