<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { sisterChurchesPage as page } from '@/content/pages/sisterChurchesPage'
import { sisterChurches } from '@/content/sisterChurches'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import Plate from '@/components/Plate.vue'
import Verse from '@/components/Verse.vue'
import RedLetter from '@/components/RedLetter.vue'
import CrossRef from '@/components/CrossRef.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import IconPin from '@/components/icons/IconPin.vue'
import IconFacebook from '@/components/icons/IconFacebook.vue'

const chapter = chapters.find(c => c.id === 'sister-churches')!
usePageMeta(chapter)
</script>

<template>
  <div class="sister-churches">
    <ChapterOpening :numeral="chapter.numeral" :title="chapter.title" :epigraph="chapter.epigraph" />

    <Plate
      :image="page.plate.image"
      :alt="page.plate.alt"
      numeral="III"
      :caption="page.plate.caption"
      :credit="page.plate.credit"
    />

    <section class="section" aria-labelledby="together-heading">
      <h2 id="together-heading" class="section-heading">{{ page.together.heading }}</h2>
      <div class="columns">
        <div class="prose">
          <Verse v-for="(v, i) in page.together.verses" :key="i" :drop-cap="i === 0">{{ v }}</Verse>
        </div>
        <RedLetter>{{ page.together.quote }}</RedLetter>
      </div>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section class="section" aria-labelledby="community-heading">
      <h2 id="community-heading" class="section-heading">{{ page.community.heading }}</h2>
      <p class="community__intro">{{ page.community.intro }}</p>
      <div class="community__grid">
        <CrossRef v-for="church in sisterChurches" :key="church.name" :title="church.name">
          <p :lang="church.lang">{{ church.service }}</p>
          <ExternalLink v-if="church.facebookUrl" :href="church.facebookUrl"><IconFacebook /> Facebook Page</ExternalLink>
          <ExternalLink v-if="church.mapsUrl && church.address" :href="church.mapsUrl"><IconPin /> {{ church.address }}</ExternalLink>
        </CrossRef>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sister-churches :deep(.columns) { align-items: center; }
.community__intro { font-style: italic; color: var(--ink-soft); margin-block: calc(var(--space-s) * -1) var(--space-l); }
.community__grid { display: grid; gap: var(--space-m); grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); }
</style>
