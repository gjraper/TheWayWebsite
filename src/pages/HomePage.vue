<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { home } from '@/content/pages/home'
import { fullAddress, site } from '@/content/site'
import { usePageMeta } from '@/composables/usePageMeta'
import Plate from '@/components/Plate.vue'
import Verse from '@/components/Verse.vue'
import RedLetter from '@/components/RedLetter.vue'
import CrossRef from '@/components/CrossRef.vue'
import JoinUs from '@/components/JoinUs.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import IconPin from '@/components/icons/IconPin.vue'
import IconFacebook from '@/components/icons/IconFacebook.vue'
import IconCalendar from '@/components/icons/IconCalendar.vue'
import IconArrow from '@/components/icons/IconArrow.vue'
import { RouterLink } from 'vue-router'

const chapter = chapters[0]!
usePageMeta(chapter)
</script>

<template>
  <div class="home">
    <!-- Title page -->
    <header class="title-page">
      <p class="label title-page__kicker">{{ home.titlePage.place }}</p>
      <h1 id="page-title" tabindex="-1" class="title-page__title">
        <picture>
          <img src="/images/logo/the-way-ink.png" :alt="site.shortName" width="672" height="413" class="title-page__logo" fetchpriority="high" />
        </picture>
        <span class="title-page__sub">{{ home.titlePage.kicker }}</span>
      </h1>
      <p class="title-page__rule" aria-hidden="true"><span>✦</span></p>
      <p class="title-page__time">{{ site.service.timeWords }}</p>
      <p class="title-page__welcome">{{ home.titlePage.welcome }}</p>
    </header>

    <Plate
      :image="home.plate.image"
      :alt="home.plate.alt"
      numeral="I"
      :caption="home.plate.caption"
      priority
    />

    <section class="section" aria-labelledby="heart-heading">
      <h2 id="heart-heading" class="section-heading">{{ home.heart.heading }}</h2>
      <div class="columns">
        <div class="prose">
          <Verse v-for="(v, i) in home.heart.verses" :key="i" :n="i + 1" :drop-cap="i === 0">{{ v }}</Verse>
          <p class="heart__link">
            <RouterLink :to="home.heart.link.to" class="text-link">{{ home.heart.link.label }} <IconArrow /></RouterLink>
          </p>
        </div>
        <RedLetter size="large">{{ home.heart.quote }}</RedLetter>
      </div>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section id="services" class="section" aria-labelledby="gather-heading">
      <h2 id="gather-heading" class="section-heading">{{ home.gather.heading }}</h2>
      <p class="gather__intro">{{ home.gather.intro }}</p>
      <div class="gather__grid">
        <CrossRef :label="site.service.shortLabel" :title="home.gather.inPerson.title">
          <p>{{ home.gather.inPerson.text }}</p>
          <ExternalLink :href="site.address.mapsUrl"><IconPin /> {{ fullAddress }}</ExternalLink>
        </CrossRef>
        <CrossRef :label="site.service.shortLabel" :title="home.gather.online.title">
          <p>{{ home.gather.online.text }}</p>
          <ExternalLink :href="site.service.online.url"><IconFacebook /> {{ site.service.online.platform }}</ExternalLink>
        </CrossRef>
      </div>
      <p class="gather__links">
        <RouterLink :to="home.gather.visitLink.to" class="text-link">{{ home.gather.visitLink.label }} <IconArrow /></RouterLink>
        <a :href="site.calendarFile" class="text-link"><IconCalendar /> {{ home.gather.calendarLabel }}</a>
      </p>
    </section>

    <JoinUs />
  </div>
</template>

<style scoped>
.title-page {
  display: grid;
  justify-items: center;
  text-align: center;
  padding-block: var(--space-xl) var(--space-m);
}
.title-page__title { display: grid; justify-items: center; gap: var(--space-2xs); outline: none; }
.title-page__logo {
  width: clamp(13rem, 42vw, 22rem);
  height: auto;
  margin-block: var(--space-m) var(--space-2xs);
}
.title-page__sub {
  font-family: var(--font-display);
  font-weight: 500;
  font-size: var(--step-3);
  letter-spacing: 0.08em;
  font-variant: small-caps;
  color: var(--ink);
}
.title-page__kicker { color: var(--rubric); }
.title-page__rule {
  display: flex;
  align-items: center;
  gap: var(--space-s);
  width: min(20rem, 70%);
  margin-block: var(--space-m);
  color: var(--gilt);
}
.title-page__rule::before, .title-page__rule::after {
  content: '';
  flex: 1;
  height: 1px;
  background: currentColor;
}
.title-page__time { font-style: italic; font-size: var(--step-1); color: var(--ink-soft); }
.title-page__welcome {
  margin-block-start: var(--space-2xs);
  font-family: var(--font-ui);
  font-size: var(--step--2);
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.heart__link { margin-block-start: var(--space-m); }
.home :deep(.columns) { align-items: center; }

.gather__intro { font-style: italic; color: var(--ink-soft); margin-block: calc(var(--space-s) * -1) var(--space-l); }
.gather__grid { display: grid; gap: var(--space-m); grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
.gather__links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-s) var(--space-l);
  margin-block-start: var(--space-l);
}
</style>
