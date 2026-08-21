<script setup lang="ts">
import { MAX_DAY, MIN_RATING } from '../game/engine'
import { useGameStore } from '../stores/game'

const store = useGameStore()
</script>

<template>
  <div class="title-screen">
    <div class="card-panel">
      <p class="kicker">Аванпост Гелиос · лунная логистика</p>
      <h1>Lunar Supply Run</h1>
      <ol>
        <li>
          Семь лунных дней ({{ MAX_DAY }}), смена с <b>08:00 до 22:00</b>. Часы идут всегда, как в Sims — даже
          пока думаешь. После 22:00 новые рейсы нельзя: нажми «Следующий день». Удержать рейтинг
          <b>не ниже {{ MIN_RATING }}</b>.
        </li>
        <li>
          Сначала груз, потом ровер. Рейс не стартует сам — кнопка «Запустить рейс» только после выбора
          машины, которая влезает по кузову и батарее.
        </li>
        <li>
          Зоны разные: Море быстрое, Тёмная сторона медленная и опасная. Тяжёлый груз жрёт батарею и поднимает
          риск.
        </li>
        <li>Один ящик <b>неподъёмный</b> (420 кг) — это не баг.</li>
        <li>Луну <b>крутят курсором</b>. Ящики есть и на обратной стороне.</li>
        <li>Ровер <b>едет по поверхности</b>. Исход рейса — по прибытии на Гелиос.</li>
      </ol>
      <div class="actions">
        <button class="btn btn-gold" type="button" @click="store.startShift()">Начать смену</button>
        <button v-if="store.hasSave" class="btn btn-ghost on-light" type="button" @click="store.continueShift()">
          Продолжить
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.title-screen {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(circle at 18% 20%, #c9a0ff 0%, transparent 28%),
    radial-gradient(circle at 82% 70%, #2eb8b8 0%, transparent 26%),
    radial-gradient(ellipse at 50% 40%, #3a5488 0%, #1a2744 72%);
}

.card-panel {
  width: min(640px, 92vw);
  background: var(--surface);
  color: var(--ink);
  border-radius: 16px;
  padding: 28px 32px;
  border: 2px solid var(--gold);
}

.kicker {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}

h1 {
  margin: 6px 0 16px;
  font-size: 32px;
  letter-spacing: 0.04em;
}

ol {
  margin: 0 0 24px;
  padding-left: 20px;
  display: grid;
  gap: 10px;
  font-size: 15px;
  line-height: 1.45;
}

.actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
