<script setup lang="ts">
/** A text before and after, with the words that differ marked. */
import { computed } from 'vue'
import { fill, shorten, wordDiff } from '../lib/words'
import { tokens } from '../store'
const { before, after } = defineProps<{ before?: string; after?: string; /** Taken away altogether, not emptied. */ gone?: boolean }>()
const d = computed(() => {
  // {time} and the like as visitors see them, unless that is the very thing that changed.
  const [b, a] = [before, after].map(t => fill(t ?? '', tokens.value))
  const x = a === b ? wordDiff(before ?? '', after ?? '') : wordDiff(b!, a!)
 ; return { before: shorten(x.before), after: shorten(x.after) }
})
</script>

<template>
  <div class="marked">
    <p v-if="before"><span class="marked__name">Before</span><span class="marked__text"><template v-for="(p, i) in d.before" :key="i"><del v-if="p.mark && after">{{ p.text }}</del><template v-else>{{ p.text }}</template></template></span></p>
    <p v-if="after"><span class="marked__name">{{ before ? 'Now' : 'New' }}</span><span class="marked__text"><template v-for="(p, i) in d.after" :key="i"><ins v-if="p.mark && before">{{ p.text }}</ins><template v-else>{{ p.text }}</template></template></span></p>
    <p v-if="before && !after && !gone" class="help">This is empty now.</p>
  </div>
</template>
