<script setup lang="ts">
import { computed, onMounted } from 'vue'
import BootScreen from './components/BootScreen.vue'
import EventLog from './components/EventLog.vue'
import GameSidebar from './components/GameSidebar.vue'
import HudBar from './components/HudBar.vue'
import MoonMap from './components/MoonMap.vue'
import TitleScreen from './components/TitleScreen.vue'
import { useGameStore } from './stores/game'

const store = useGameStore()
const overlayOpen = computed(
  () => store.uiPhase === 'game' && store.meta && store.meta.status !== 'playing',
)

onMounted(() => {
  void store.hydrate()
})
</script>

<template>
  <BootScreen v-if="store.uiPhase === 'boot'" />
  <TitleScreen v-else-if="store.uiPhase === 'title'" />

  <div v-else class="shell">
    <p v-if="store.bootError" class="banner danger">{{ store.bootError }}</p>
    <HudBar />
    <div class="stage">
      <div class="map-slot">
        <MoonMap />
        <EventLog />
      </div>
      <GameSidebar />
    </div>

    <div v-if="overlayOpen" class="overlay" role="dialog">
      <div class="modal">
        <h1 v-if="store.meta?.status === 'won'">Смена закрыта</h1>
        <h1 v-else>База потеряла доверие</h1>
        <p>
          Кредиты: <b>{{ store.meta?.credits }}</b> · рейтинг:
          <b>{{ store.meta?.rating }}</b>
        </p>
        <p class="muted">
          {{
            store.meta?.status === 'won'
              ? 'Семь лунных дней позади. Рейтинг базы удержан.'
              : 'Рейтинг упал ниже 40. Гелиос больше не доверяет логистике.'
          }}
        </p>
        <button class="btn btn-gold" type="button" @click="store.backToTitle()">На экран правил</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shell {
  height: 100vh;
  overflow: hidden;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
}

.banner {
  margin: 0;
  padding: 8px 16px;
  font-size: 12px;
  background: #5a2430;
}

.stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  min-height: 0;
  overflow: hidden;
}

.map-slot {
  position: relative;
  min-height: 0;
  min-width: 0;
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(26, 39, 68, 0.78);
  display: grid;
  place-items: center;
  z-index: 20;
}

.modal {
  width: min(440px, 92vw);
  background: var(--surface);
  color: var(--ink);
  border: 2px solid var(--gold);
  border-radius: 12px;
  padding: 24px;
}

h1 {
  margin: 0 0 8px;
  font-size: 22px;
  color: var(--ink);
}

p {
  margin: 0 0 12px;
}
</style>
