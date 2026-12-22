<script setup lang="ts">
/** A new event that was begun and is not on the calendar yet: nobody should think it is. */
import { newEvent, newEventProblems, throwAwayEvent } from '../store'
const emit = defineEmits<{ gone: [] }>()
const throwAway = async () => { if (await throwAwayEvent()) emit('gone') }
</script>

<template>
  <div v-if="newEvent" class="note unfinished" role="group" aria-label="A new event that is not finished">
    <p><strong>New event, not on the calendar yet: {{ newEvent.title.trim() || 'without a name' }}</strong></p>
    <p>{{ newEventProblems.length ? 'Something is still missing. It stays on this device until you finish it.' : 'It has everything it needs. Open it to add it to the calendar.' }}</p>
    <p class="note__do"><RouterLink :to="`/calendar/new${newEventProblems.length ? '?fix=1' : ''}`" class="button button--small">Finish it</RouterLink><button type="button" class="link" @click="throwAway">Throw it away</button></p>
  </div>
</template>
