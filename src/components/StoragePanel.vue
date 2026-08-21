<script setup lang="ts">
import { useGameStore } from '../stores/game'

const store = useGameStore()
</script>

<template>
  <section class="storage">
    <h2>Хранилище IndexedDB</h2>
    <p class="muted">База <code>lunar-supply-run</code> · таблицы meta / rovers / orders / deliveries / events</p>
    <ul>
      <li>meta: {{ store.storage.meta }}</li>
      <li>rovers: {{ store.storage.rovers }}</li>
      <li>orders: {{ store.storage.orders }}</li>
      <li>deliveries: {{ store.storage.deliveries }}</li>
      <li>events: {{ store.storage.events }}</li>
    </ul>
  </section>
</template>

<style scoped>
.storage {
  padding: 10px 12px;
  border-top: 1px solid var(--line);
  font-size: 12px;
  color: var(--ink);
}

h2 {
  margin: 0 0 4px;
  font-size: 13px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

p {
  margin: 0 0 6px;
}

ul {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  list-style: none;
  margin: 0;
  padding: 0;
  font-family: var(--mono);
  color: var(--teal);
}

code {
  color: var(--gold);
}
</style>
