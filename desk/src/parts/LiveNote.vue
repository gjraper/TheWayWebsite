<script setup lang="ts">
/** After publishing: on its way, and then live. The brush stroke is drawn while the website is made.
 *  In full on the start screen, one line on the others. */
import { computed, onBeforeUnmount, ref } from 'vue'
import { SLOW, closeLive, state } from '../store'

defineProps<{ full: boolean }>()
const now = ref(Date.now())
const clock = setInterval(() => { now.value = Date.now() }, 5000)
onBeforeUnmount(() => clearInterval(clock))
const slow = computed(() => !!state.live && now.value - state.live.since > SLOW)
/** Drawn to nine tenths in about two and a half minutes; the last tenth is the website saying yes. */
const drawn = computed(() => (state.live?.state === 'live' ? 1 : Math.min(0.9, 0.06 + (now.value - (state.live?.since ?? 0)) / 170_000)))
</script>

<template>
  <div class="live" :class="{ 'live--on': state.live, 'live--line': !full }">
    <div role="status">
      <template v-if="state.live?.state === 'going'">
        <p class="live__say">On its way to the website</p>
        <p v-if="!full">It takes about two minutes.</p>
        <p v-else-if="slow">This takes longer than it should. Your words are safe, and the website still shows the version from before. If it is not there in an hour, tell the person who looks after the website.</p>
        <p v-else>It takes about two minutes. You can go on working, or close this page.</p>
      </template>
      <template v-else-if="state.live && state.local">
        <p class="live__say">Saved on this computer</p>
        <p v-if="full">You are trying the Desk out, so your changes went into the website’s files on this computer. Nothing was sent to the real website.</p>
      </template>
      <template v-else-if="state.live">
        <p class="live__say">It is live</p>
        <p v-if="full">Everyone can see it now.</p>
      </template>
    </div>
    <template v-if="state.live">
      <span v-if="full && !(state.live.state === 'live' && state.local)" class="live__line" :style="{ '--drawn': drawn }" aria-hidden="true" />
      <p v-if="state.live.state === 'live'" class="live__do">
        <a v-if="full && state.siteUrl" class="link" :href="state.siteUrl" target="_blank" rel="noopener">See the website<span class="visually-hidden"> (opens a new tab)</span></a>
        <button type="button" class="link" @click="closeLive">Close this message</button>
      </p>
    </template>
  </div>
</template>
