<script setup lang="ts">
const STARS = Array.from({ length: 36 }, (_, i) => ({
  cx: (i * 73 + 18) % 280,
  cy: (i * 47 + 12) % 180,
  r: 0.7 + (i % 3) * 0.45,
}))
</script>

<template>
  <div class="boot" role="status" aria-live="polite">
    <svg class="moon" viewBox="0 0 280 180" aria-hidden="true">
      <circle v-for="star in STARS" :key="`${star.cx}-${star.cy}`" v-bind="star" fill="#fff6e8" opacity="0.55" />
      <g class="spin">
        <circle cx="140" cy="96" r="54" fill="#f3e6c8" />
        <ellipse cx="118" cy="82" rx="10" ry="7" fill="#c9a078" opacity="0.55" />
        <ellipse cx="158" cy="110" rx="14" ry="8" fill="#e8c99a" opacity="0.7" />
        <ellipse cx="136" cy="120" rx="7" ry="5" fill="#c9a078" opacity="0.5" />
      </g>
    </svg>
    <p class="title">LUNAR SUPPLY RUN</p>
    <p class="sub">Аванпост Гелиос поднимает смену…</p>
  </div>
</template>

<style scoped>
.boot {
  min-height: 100vh;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  background: radial-gradient(ellipse at 50% 40%, #3a5488 0%, #1a2744 70%);
}

.moon {
  width: min(420px, 80vw);
}

.spin {
  transform-origin: 140px 96px;
  animation: spin 8s linear infinite;
}

.title {
  margin: 8px 0 0;
  letter-spacing: 0.22em;
  font-weight: 700;
  color: var(--gold);
}

.sub {
  margin: 0;
  color: var(--dust);
  font-size: 14px;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
