<script setup lang="ts">
/** A question about these words that nobody has answered yet. */
import { stay } from '../form'
import { answer, type Asked } from '../store'
defineProps<{ asked: Asked }>()
</script>

<template>
  <div class="note" role="group" aria-label="A question about this">
    <template v-if="!asked.answered">
      <p><strong>Is this right?</strong> {{ asked.ask.question }}</p>
      <p class="note__do"><button type="button" class="button button--small" @click="answer(asked, true); stay($event, '.note')">Yes, this is right</button><span>{{ asked.changed ? 'You changed it. Press this if that is the answer.' : 'If not, change it below first. Then press this.' }}</span></p>
    </template>
    <p v-else class="note__do"><span role="status">Thank you. This is marked as right.</span><button type="button" class="link" @click="answer(asked, false); stay($event, '.note')">Take that back</button></p>
  </div>
</template>
