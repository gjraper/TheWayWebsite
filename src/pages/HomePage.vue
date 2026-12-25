<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { chapters } from '@/content/chapters'
import { home } from '@/content/pages/home'
import { fullAddress, site } from '@/content/site'
import { ui } from '@/content/ui'
import { shareImageUrl, SITE_URL, usePageMeta, useSearchData } from '@/composables/usePageMeta'
import { churchData } from '@/lib/searchData'
import ExternalLink from '@/components/ExternalLink.vue'
import JoinUs from '@/components/JoinUs.vue'
import ResponsiveImage from '@/components/ResponsiveImage.vue'
import ServiceTime from '@/components/ServiceTime.vue'
import SplitText from '@/components/SplitText.vue'
import TheLettering from '@/components/TheLettering.vue'
import TheLogo from '@/components/TheLogo.vue'
import { letteringWords } from '@/components/lettering'
import IconArrow from '@/components/icons/IconArrow.vue'
import IconCalendar from '@/components/icons/IconCalendar.vue'
import IconFacebook from '@/components/icons/IconFacebook.vue'
import IconPin from '@/components/icons/IconPin.vue'

usePageMeta(chapters[0]!)
if (import.meta.env.SSR) useSearchData('church', churchData(SITE_URL, { description: home.description, image: shareImageUrl }))
const others = chapters.slice(1)
</script>

<template>
  <!-- Half past five: the logo is written in the dark, and its last stroke becomes the line. -->
  <header class="hero" data-sky="0.1,0.3" data-tone="night">
    <div class="hero__in over">
      <h1 id="page-title" tabindex="-1" class="hero__title">
        <!-- The name in words, for search engines and screen readers; the rest of the heading draws it. -->
        <span class="visually-hidden">{{ site.name }}</span>
        <span class="hero__logo" aria-hidden="true">
          <TheLogo :label="site.shortName" written="load" />
          <span class="hero__pen" data-way="98.6,72.8 own" data-way-wait="2420" aria-hidden="true" />
          <span class="hero__pen hero__pen--out" data-way="100,69.5 own" aria-hidden="true" />
        </span>
        <TheLettering v-if="home.title === letteringWords" class="hero__lettering" :label="home.title" aria-hidden="true" />
        <SplitText v-else class="hero__sub poster enter" :text="home.title" aria-hidden="true" />
      </h1>
      <div class="hero__facts enter-soft">
        <p class="lead">{{ site.service.timeWords }}.<br>{{ home.welcome }}</p>
        <p class="hero__where ui">
          <ServiceTime /><br>
          <ExternalLink :href="site.address.mapsUrl">{{ fullAddress }}</ExternalLink>
        </p>
        <p class="actions">
          <RouterLink to="/visit" class="button">{{ ui.planVisit }} <IconArrow /></RouterLink>
          <ExternalLink :href="site.service.online.url" class="link">{{ ui.watchLive }}</ExternalLink>
        </p>
      </div>
    </div>
    <!-- Down the margin, past the facts, before it turns in to write its notes. -->
    <span class="way way--a" data-way="96.4" data-way-s="96.6" aria-hidden="true" />
    <span class="way way--a2" data-way="96.4" data-way-s="96.6" aria-hidden="true" />
  </header>

  <!-- First light: who we are, lit word by word as it is read. -->
  <section class="heart" data-sky="0.3,0.44" data-tone="night" aria-labelledby="heart-heading">
    <span class="heart__bank" aria-hidden="true"><span /></span>
    <!-- Praise and worship: the first thing the line writes is two notes under one beam. Then back to the edge, clear of the words. -->
    <span class="way way--b" data-way="86.5 duet:0.9" data-way-s="76 duet" aria-hidden="true" />
    <span class="way way--b1" data-way="96.6" data-way-s="96.4" aria-hidden="true" />
    <!-- Close to the edge beside the words: on wide screens they reach far to the right. -->
    <span class="way way--b2" data-way="96.2" data-way-s="95.6" aria-hidden="true" />
    <div class="wrap">
      <h2 id="heart-heading" class="subheading heart__heading" data-reveal="rise">{{ home.heart.heading }}</h2>
      <SplitText as="p" class="poster heart__text" data-ink :text="home.heart.verses[0]" />
    </div>
    <!-- "Authentic faith and purposeful living", then the cross, at first light above the city. -->
    <span class="way way--c" data-way="70 cross" data-way-s="62 cross" aria-hidden="true" />
  </section>

  <!-- Daylight: the room itself. -->
  <section class="room ground ground--torn section" data-tone="morning">
    <span class="way way--d" data-way="2.6" aria-hidden="true" />
    <figure class="wrap room__photo" data-scrub="1,0">
      <div class="room__frame" data-reveal="sweep">
        <ResponsiveImage :name="home.plate.image" :alt="home.plate.alt" sizes="(min-width: 105rem) 96rem, 92vw" />
        <!-- phones: the line dives behind the photograph and comes out below it, clear of the caption -->
        <span class="way way--behind" data-way="88" aria-hidden="true" />
      </div>
      <figcaption class="ui soft">{{ home.plate.caption }}</figcaption>
    </figure>
    <div class="wrap room__words">
      <p class="lead room__story" data-reveal="rise">{{ home.heart.verses[1] }}</p>
      <span class="way way--e" data-way="95" data-way-s="96.2" aria-hidden="true" />
      <blockquote class="poster red-letter room__quote" data-reveal="words"><SplitText as="p" :text="home.heart.quote" /></blockquote>
      <span class="way way--e2" data-way="96" data-way-s="96.4" aria-hidden="true" />
      <p class="room__link" data-reveal="rise"><RouterLink :to="home.heart.link.to" class="link">{{ home.heart.link.label }} <IconArrow /></RouterLink></p>
    </div>
    <span class="way way--f" data-way="79 eighth" data-way-s="74 eighth" aria-hidden="true" />
    <!-- phones: on to the other side, clear of the next heading -->
    <span class="way way--f2" data-way="2.4" aria-hidden="true" />
  </section>

  <!-- Two ways in. -->
  <section id="services" class="gather ground" data-tone="morning" aria-labelledby="gather-heading">
    <div class="wrap">
      <SplitText as="h2" id="gather-heading" class="heading gather__heading" data-reveal="words" :text="home.gather.heading" />
      <p class="lead soft gather__intro" data-reveal="rise">{{ home.gather.intro }}</p>
      <div class="gather__doors">
        <!-- phones: across behind the two doors -->
        <span class="way way--g1" data-way="2.4" aria-hidden="true" />
        <span class="way way--g2" data-way="97" aria-hidden="true" />
        <ExternalLink :href="site.address.mapsUrl" class="door" data-reveal="rise" data-keep>
          <span class="door__title heading">{{ home.gather.inPerson.title }}</span>
          <span class="lead">{{ home.gather.inPerson.text }}</span>
          <span class="door__go ui"><IconPin /> {{ fullAddress }}</span>
        </ExternalLink>
        <ExternalLink :href="site.service.online.url" class="door door--online" data-tone="night" data-reveal="rise" data-keep>
          <span class="door__title heading">{{ home.gather.online.title }}</span>
          <span class="lead">{{ home.gather.online.text }}</span>
          <span class="door__go ui"><IconFacebook /> {{ site.service.online.platform }}</span>
        </ExternalLink>
      </div>
      <p class="actions gather__links" data-reveal="rise">
        <RouterLink :to="home.gather.visitLink.to" class="link">{{ home.gather.visitLink.label }} <IconArrow /></RouterLink>
        <a :href="site.calendarFile" class="link"><IconCalendar /> {{ home.gather.calendarLabel }}</a>
      </p>
    </div>
    <span class="way way--g" data-way="82" aria-hidden="true" />
  </section>

  <!-- The other chapters. -->
  <nav class="index ground ground--torn-end section" data-tone="morning" :aria-label="ui.nav.others">
    <span class="way way--h" data-way="96" data-way-s="97" aria-hidden="true" />
    <span class="way way--h2" data-way="97" aria-hidden="true" />
    <ol class="wrap index__list">
      <li v-for="c in others" :key="c.id" data-reveal="rise">
        <RouterLink :to="c.path" class="index__item">
          <span class="index__name poster">{{ c.title }}</span>
          <span v-if="c.epigraph" class="index__line lead">{{ c.epigraph }}</span>
        </RouterLink>
      </li>
    </ol>
  </nav>

  <JoinUs />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* --- Hero --- */
.hero {
  position: relative;
  display: grid;
  min-height: 100svh;
  padding: calc(var(--nav-h) + var(--s-5)) var(--gutter) clamp(2rem, 7svh, 5rem);
  color: var(--fg);
}
.hero__in { display: grid; align-content: space-between; gap: var(--s-6); }
.hero__title { outline: none; }
.hero__logo { position: relative; display: block; width: var(--logo); }
.hero__pen { position: absolute; inset: 0; }
/* Where the tail turns down: a little past the logo, but always on the page. */
.hero__pen--out { inset-inline: 100% auto; width: min(13%, (100vw - var(--gutter) - 100%) * 0.5); }
.hero__lettering { width: calc(var(--logo) * 0.86); margin-block-start: calc(var(--s-3) * -1); }
.hero__sub { display: block; margin-block-start: var(--s-4); font-size: var(--h-l); }
.hero__sub.enter { --enter: 1000ms; }
.hero__facts { --enter: 600ms; --after: 0ms; display: grid; gap: var(--s-5); align-items: end; }
.hero__where { font-size: var(--t-ui); line-height: 1.6; }
.hero__where :deep(.service-time__label) { display: block; }
.hero__where a { display: inline-block; padding-block: 0 1.5em; margin-block: 0 -1.5em; outline-offset: 2px; } /* all the room to touch it is below: a ring around it must not cross out the time above */
.way--a { top: 74%; }
.way--a2 { top: 90%; }
@media (min-width: 48rem) { .hero__where :deep(.service-time__label) { display: inline; } }
/* Contrast themes put a ground behind every line of words on the sky, but none behind a block inside a line. */
@media (forced-colors: active) { .hero__where :deep(.service-time__label) { width: fit-content; background: Canvas; } }
@media (min-width: 60rem) {
  .hero__facts { grid-template-columns: auto 1fr; column-gap: var(--s-7); padding-inline-end: var(--s-7); }
  .hero__facts .actions { grid-column: 1 / -1; }
}
@media (min-width: 80rem) {
  .hero__facts { grid-template-columns: auto 1fr auto; column-gap: var(--s-6); }
  .hero__facts .actions { grid-column: auto; }
}

/* Phones: the words stand in the sky, right above the city, and the first button on the trees below it. (Where the horizon is: tokens.css, --words.) */
@media (max-width: 27.99rem), (max-width: 47.99rem) and (min-height: 38rem) {
  .hero { padding-block-start: calc(var(--nav-h) + var(--s-4)); }
  .hero__in { align-content: start; gap: var(--s-5); }
  .hero__facts { gap: var(--s-3); margin-block-start: max(0px, var(--sky) * var(--horizon) - var(--words)); }
  .hero__facts .lead { font-size: clamp(1.08rem, 5.4vw, var(--t-l)); } /* the hour on one line, also on a small phone */
  .hero__facts .actions { margin-block-start: calc(min(10.1vw, 2.5rem) + var(--roofs, 0px)); }
}

/* --- Heart --- */
/* (at least enough room for the notes and the cross in a low window) */
.heart { --above: max(26svh, 14rem); --below: max(46svh, 24rem); position: relative; padding-block: var(--above) var(--below); color: var(--fg); }
/* A bank of night stands behind the words while they pass over the sunrise. */
.heart__bank { position: absolute; inset: 0; visibility: hidden; }
.heart__bank > span { position: sticky; top: 0; display: block; height: min(100svh, 100%); }
.heart__bank > span::before { content: ''; position: absolute; inset: 0; background: var(--bank-stage); visibility: visible; will-change: opacity; }
[data-motion='calm'] .heart__bank { background: var(--bank-calm); visibility: visible; }
[data-motion='calm'] .heart__bank > span { display: none; }
.heart__heading { margin-block-end: var(--s-6); color: var(--accent); }
.heart__text { max-width: 17em; font-size: var(--h-l); line-height: 1.06; font-weight: 520; }
.way--b { top: calc(var(--above) - 6rem); }
.way--b1 { top: calc(var(--above) + 5rem); }
.way--b2 { top: 60%; }
.way--c { top: calc(100% - var(--below) / 2); }
@media (min-width: 48rem) and (max-width: 49.99rem) { .way--b2 { top: calc(100% - var(--below)); } } /* the last line may be a full one here: past it first */

/* --- Room --- */
.way--d { top: 16%; }
.room { padding-block-start: var(--s-8); }
.room__frame { position: relative; overflow: hidden; }
.room__frame :deep(img) { width: 100%; scale: calc(1.14 - var(--p, 1) * 0.14); transform-origin: 50% 40%; }
.room__photo figcaption { margin-block-start: var(--s-3); }
.room__words { display: grid; gap: var(--s-7); padding-block-start: var(--s-8); }
.room__story { max-width: 22em; text-wrap: balance; }
.room__quote { max-width: 11em; }
@media (min-width: 48rem) and (max-width: 49.99rem) { .room__quote { max-width: 10em; } } /* clear of the line */
.way--e { top: 12%; }
.way--e2 { top: 56%; }
.way--f { top: calc(85% + 5.5rem); }
.way--f2 { top: calc(90% + 4.5rem + 9.75vw); } /* below the foot of the note, which grows with the page */
.way--behind { top: 100%; }
@media (min-width: 48rem) { .way--behind, .way--f2, .way--g1, .way--g2, .way--h2 { display: none; } }
@media (max-width: 47.99rem) { .way--g { display: none; } }
@media (min-width: 60rem) {
  .room__story { margin-inline-start: 50%; }
}

@media (max-width: 47.99rem) {
  .heart__text { max-width: 9.4em; }
  .heart { --above: max(26svh, 10rem); --below: max(46svh, 16rem); }
  .way--b { top: calc(var(--above) - 7.5rem); }
  .way--b1 { top: calc(var(--above) + max(-1.25rem, 8.4vw - 4.5rem)); } /* below the foot of the notes, which grow with the page */
  .way--b2 { top: calc(100% - var(--below)); }
  .way--e2 { top: 74%; }
  .way--f { top: 90%; }
  /* reading text leaves the line its margin */
  .room__story { padding-inline-end: var(--s-4); }
  .room__quote { padding-inline-end: var(--s-2); }
  .room__photo figcaption { padding-inline-end: var(--s-6); }
}

/* --- Gather --- */
.gather { position: relative; padding-block: var(--s-7) var(--s-8); }
.gather__heading { max-width: 12em; }
.gather__intro { text-wrap: balance; margin-block: var(--s-5) var(--s-7); }
.gather__doors { display: grid; gap: var(--s-4); }
.door {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  grid-template-rows: 1fr auto auto;
  gap: var(--s-3);
  min-height: clamp(17rem, 32vw, 29rem);
  padding: clamp(1.5rem, 3vw, 3rem);
  background: var(--bg-raised);
  color: var(--fg);
  text-decoration: none;
  transition: color var(--dur-1) 80ms;
}
.door--online { background: var(--night); --focus: var(--red-letter); } /* the ring lies outside, on the daylight */
@media (forced-colors: active) { .door { border: 1px solid; } }
.door::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--gold);
  mask: var(--brush-sweep) 100% 50% / 300% 130% no-repeat;
  transition: mask-position var(--dur-3) var(--ease-out);
}
.door:hover, .door:focus-visible { color: var(--ink); }
.door:hover::before, .door:focus-visible::before { mask-position: 0 50%; }
.door__title { margin-block-end: var(--s-6); }
.door > .lead { max-width: 20em; text-wrap: balance; }
.door__go { text-wrap: balance; display: flex; align-items: center; gap: 0.5em; font-size: var(--t-ui); margin-block-start: var(--s-3); }
.gather__links { margin-block-start: var(--s-6); }
.gather__doors { position: relative; }
.way--g1 { top: -0.5rem; }
.way--g2 { top: calc(100% + 0.5rem); }
.way--h2 { top: calc(100% - var(--s-9)); }
.way--g { top: 66%; }
@media (min-width: 48rem) { .gather__doors { grid-template-columns: 1.25fr 1fr; } }
@media (min-width: 60rem) { .door__title { font-size: var(--x-m); line-height: 0.92; letter-spacing: -0.035em; } }

/* --- Index --- */
.index { padding-block: var(--s-7) var(--s-9); }
.index__list { list-style: none; padding: 0; }
.index__item { position: relative; display: grid; gap: var(--s-2) var(--s-7); align-items: center; padding-block: clamp(0.7rem, 1.5vw, 1.4rem); text-decoration: none; }
.index__name { transition: transform var(--dur-3) var(--ease-out), color var(--dur-1); }
.index__line { padding-inline-end: var(--s-6); color: var(--fg-soft); text-wrap: balance; } /* (the line comes down at its end) */
.index__item:hover .index__name { color: var(--accent); transform: translateX(1.2vw); }
.way--h { top: 20%; }
@media (min-width: 60rem) {
  .index__item { grid-template-columns: 1.9fr 1fr; }
}
</style>
