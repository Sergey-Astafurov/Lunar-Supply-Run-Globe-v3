<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useGameStore } from '../stores/game'

const store = useGameStore()

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') store.closeLog()
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="store.logOpen" class="scrim" @click="store.closeLog()">
    <section class="drawer" role="dialog" aria-label="Журнал смены" @click.stop>
      <div class="head">
        <h2>Журнал</h2>
        <button class="btn btn-ghost on-light" type="button" @click="store.closeLog()">Закрыть</button>
      </div>
      <p v-if="store.flash" class="flash">{{ store.flash }}</p>
      <p v-if="store.busy" class="muted">Ровер в пути — новый день недоступен, пока машина не вернётся.</p>
      <ol>
        <li v-for="event in store.events" :key="event.id" :class="event.type">
          <span class="hud-num">Д{{ event.day }}</span>
          {{ event.message }}
        </li>
      </ol>
      <div class="foot">
        <button class="btn btn-danger" type="button" @click="store.backToTitle()">Новая смена</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.scrim {
  position: absolute;
  inset: 0;
  background: rgba(26, 39, 68, 0.45);
  display: flex;
  justify-content: flex-end;
  z-index: 8;
}

.drawer {
  width: min(360px, 92vw);
  height: 100%;
  background: var(--surface);
  color: var(--ink);
  border-left: 1px solid var(--line);
  display: grid;
  grid-template-rows: auto auto auto minmax(0, 1fr) auto;
  padding: 16px;
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

h2 {
  margin: 0;
  font-size: 16px;
}

.flash {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--teal);
}

.muted {
  margin: 8px 0 0;
  font-size: 12px;
}

ol {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  overflow: auto;
  font-size: 13px;
}

li {
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

li .hud-num {
  color: var(--teal);
  margin-right: 8px;
}

.fail,
.lost,
.expired,
.warning {
  color: var(--danger);
}

.success,
.won {
  color: var(--ok);
}

.foot {
  padding-top: 12px;
}
</style>
