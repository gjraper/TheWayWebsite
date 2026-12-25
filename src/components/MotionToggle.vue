<script setup lang="ts">
import { onMounted } from 'vue'
import { motion, setMotion, syncMotion } from '@/composables/motionPref'
import { ui } from '@/content/ui'

onMounted(syncMotion)
</script>

<template>
  <button type="button" class="motion-toggle ui" role="switch" :aria-checked="motion === 'full'" @click="setMotion(motion === 'full' ? 'calm' : 'full')">
    {{ ui.motion.label }}
    <span class="motion-toggle__track" aria-hidden="true"><span /></span>
    <span aria-hidden="true">{{ motion === 'full' ? ui.motion.on : ui.motion.off }}</span>
  </button>
</template>

<style scoped>
.motion-toggle { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.6em; min-height: var(--touch); }
.motion-toggle__track { width: 2.4rem; height: 1.3rem; padding: 0.2rem; border-radius: 1rem; box-shadow: inset 0 0 0 1.5px var(--rule-strong); }
.motion-toggle__track span { display: block; width: 0.9rem; height: 0.9rem; border-radius: 50%; background: var(--fg-soft); transition: transform var(--dur-1) var(--ease-out), background-color var(--dur-1); }
[aria-checked='true'] .motion-toggle__track span { transform: translateX(1.1rem); background: var(--mark); }
@media (forced-colors: active) {
  .motion-toggle__track { outline: 1.5px solid ButtonText; outline-offset: -1.5px; }
  .motion-toggle .motion-toggle__track span { background: ButtonText; }
}
</style>
