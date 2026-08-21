<script setup lang="ts">
import { computed } from 'vue'
import { formatClock } from '../game/copy'
import { isAfterHours, MAX_DAY, MIN_RATING } from '../game/engine'
import { useGameStore } from '../stores/game'

const store = useGameStore()

const ratingClass = computed(() => {
  const rating = store.meta?.rating ?? 0
  if (rating < MIN_RATING + 8) return 'danger'
  if (rating < 55) return 'warn'
  return 'ok'
})

const afterHours = computed(() => isAfterHours(store.meta?.minutes))
</script>

<template>
  <div v-if="store.meta" class="hud-wrap">
    <header class="hud">
      <div class="brand">
        <strong>LUNAR SUPPLY RUN</strong>
        <span>Аванпост Гелиос · лунная логистика</span>
      </div>
      <dl>
        <div>
          <dt>День</dt>
          <dd class="hud-num">{{ Math.min(store.meta.day, MAX_DAY) }}/{{ MAX_DAY }}</dd>
          <dd class="clock" :class="{ warn: afterHours }">{{ formatClock(store.meta.minutes) }}</dd>
        </div>
        <div>
          <dt>Кредиты</dt>
          <dd class="hud-num">{{ store.meta.credits }}</dd>
        </div>
        <div>
          <dt>Рейтинг</dt>
          <dd class="hud-num" :class="ratingClass">{{ store.meta.rating }}</dd>
        </div>
      </dl>
      <div class="actions">
        <button
          class="btn btn-ghost"
          type="button"
          :class="{ active: store.logOpen }"
          @click="store.toggleLog()"
        >
          Журнал
        </button>
        <button
          class="btn btn-gold"
          type="button"
          :class="{ pulse: afterHours && !store.busy }"
          :disabled="store.meta.status !== 'playing' || store.busy"
          :title="
            store.busy
              ? 'Ровер ещё в пути — день нельзя закрыть'
              : 'Сроки заказов −1, зарядка батарей, новые грузы. Смена 08:00–22:00.'
          "
          @click="store.advanceDay()"
        >
          Следующий день
        </button>
      </div>
    </header>
    <p v-if="store.flash" class="toast">{{ store.flash }}</p>
  </div>
</template>

<style scoped>
.hud-wrap {
  background: var(--bg-2);
}

.hud {
  display: grid;
  grid-template-columns: minmax(180px, 260px) 1fr auto;
  gap: 16px;
  align-items: center;
  padding: 10px 16px;
  background: var(--bg-2);
  border-bottom: 1px solid rgba(255, 246, 232, 0.12);
}

.toast {
  margin: 0;
  padding: 6px 16px;
  font-size: 12px;
  color: var(--gold);
  background: var(--bg-2);
  border-bottom: 1px solid rgba(255, 246, 232, 0.12);
}

.brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand strong {
  font-size: 14px;
  letter-spacing: 0.14em;
  color: var(--gold);
}

.brand span {
  font-size: 12px;
  color: var(--dust);
}

dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(90px, 120px));
  gap: 12px;
  margin: 0;
}

dt {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--dust);
}

dd {
  margin: 0;
  font-size: 20px;
  color: var(--cream);
}

.clock {
  font-size: 12px;
  color: var(--dust);
  font-family: var(--mono);
}

.clock.warn {
  color: var(--warn);
}

.actions {
  display: flex;
  gap: 8px;
}

.active {
  border-color: var(--gold);
  color: var(--gold);
}

.pulse {
  box-shadow: 0 0 0 2px var(--gold);
}

.warn {
  color: var(--warn);
}
</style>
