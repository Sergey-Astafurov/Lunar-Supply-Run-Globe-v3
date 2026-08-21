<script setup lang="ts">
import { computed } from 'vue'
import { formatClock, pct, reasonText, roverStatusLabel, zoneLabel } from '../game/copy'
import { canDispatch, estimateRoute, isAfterHours } from '../game/engine'
import { useGameStore } from '../stores/game'

const store = useGameStore()

const roverChoices = computed(() => {
  const order = store.selectedOrder
  const meta = store.meta
  if (!order || !meta) return []
  return store.rovers.map((rover) => {
    const preview = estimateRoute(rover, order)
    const gate = canDispatch(rover, order, preview, meta)
    return { rover, gate }
  })
})

const reasons = computed(() => {
  if (!store.selectedRover || !store.selectedOrder || !store.estimate) return []
  return store.gate.reasons.map((reason) =>
    reasonText(reason, {
      roverName: store.selectedRover!.name,
      weight: store.selectedOrder!.weight,
      capacity: store.selectedRover!.capacity,
      batteryCost: store.estimate!.batteryCost,
      battery: store.selectedRover!.battery,
    }),
  )
})

function fitLabel(gate: { ok: boolean; reasons: string[] }): string {
  if (gate.reasons.includes('overweight')) return 'не влезет'
  if (gate.reasons.includes('battery')) return 'батарея'
  if (gate.reasons.includes('busy')) return 'в рейсе'
  if (gate.reasons.includes('afterHours')) return 'после 22:00'
  if (gate.ok) return 'годится'
  return 'нельзя'
}
</script>

<template>
  <section class="panel">
    <h2>Назначение рейса</h2>
    <p v-if="!store.selectedOrder" class="muted">Сначала выберите груз на карте или в списке заказов.</p>
    <template v-else>
      <p>
        Груз: <strong>{{ store.selectedOrder.title }}</strong> · {{ store.selectedOrder.weight }} кг ·
        {{ store.selectedOrder.reward }} кр.
      </p>
      <p class="muted pick-label">Кто повезёт?</p>
      <div class="rover-pick">
        <button
          v-for="choice in roverChoices"
          :key="choice.rover.id"
          class="pick"
          type="button"
          :class="{
            selected: store.selectedRover?.id === choice.rover.id,
            bad: choice.gate.reasons.includes('overweight') || choice.gate.reasons.includes('busy'),
          }"
          @click="store.selectRover(choice.rover.id)"
        >
          <strong>{{ choice.rover.name }}</strong>
          <span>{{ choice.rover.capacity }} кг · {{ roverStatusLabel[choice.rover.status] }}</span>
          <span class="fit">{{ fitLabel(choice.gate) }}</span>
        </button>
      </div>
      <p v-if="!store.selectedRover" class="muted">Выберите ровер — рейс сам не стартует.</p>
      <div v-else-if="store.estimate" class="calc">
        <p>
          <strong>{{ store.selectedRover.name }}</strong> →
          <strong>{{ store.selectedOrder.title }}</strong>
        </p>
        <ul>
          <li>Зона: {{ zoneLabel[store.estimate.orderZoneId] }} ×{{ store.estimate.speedMult.toFixed(2) }}</li>
          <li>Дистанция (туда-обратно): {{ store.estimate.distance.toFixed(1) }} ед.</li>
          <li>Штраф веса: ×{{ store.estimate.cargoFactor.toFixed(2) }}</li>
          <li>
            Батарея: нужно {{ store.estimate.batteryCost }} / есть {{ store.selectedRover.battery }}
          </li>
          <li>Шанс срыва: {{ pct(store.estimate.risk) }}</li>
          <li>В пути: ~{{ (store.estimate.durationMs / 1000).toFixed(1) }} с · часы смены идут всегда</li>
        </ul>
        <p v-if="store.meta && isAfterHours(store.meta.minutes)" class="danger">
          Уже {{ formatClock(store.meta.minutes) }}. Новые рейсы с 08:00 — закройте день.
        </p>
        <button
          class="btn btn-gold"
          type="button"
          :disabled="!store.gate.ok"
          @click="store.dispatchSelected()"
        >
          Запустить рейс
        </button>
        <ul v-if="reasons.length" class="reasons">
          <li v-for="line in reasons" :key="line">{{ line }}</li>
        </ul>
        <p v-if="store.selectedOrder.impossible" class="danger">
          Теневой кратер — этот груз никто не увезёт.
        </p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.panel h2 {
  margin: 0 0 8px;
  font-size: 13px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

.panel > p {
  margin: 0 0 10px;
  font-size: 13px;
}

.pick-label {
  margin: 12px 0 6px;
}

.rover-pick {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
}

.pick {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto auto;
  column-gap: 8px;
  text-align: left;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface-2);
  color: var(--ink);
}

.pick span:not(.fit) {
  grid-column: 1;
  font-size: 11px;
  color: var(--muted);
}

.pick .fit {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--ok);
}

.pick.selected {
  outline: 2px solid var(--teal);
  border-color: var(--teal);
}

.pick.bad .fit {
  color: var(--danger);
}

.calc p {
  margin: 0 0 8px;
  font-size: 13px;
}

ul {
  margin: 0 0 12px;
  padding-left: 16px;
  font-size: 12px;
  color: var(--muted);
}

.btn {
  width: 100%;
}

.reasons {
  color: var(--danger);
  margin-top: 10px;
}

.danger {
  margin: 8px 0 0;
  font-size: 12px;
}
</style>
