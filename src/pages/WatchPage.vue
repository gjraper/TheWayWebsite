<script setup lang="ts">
import { chapters } from '@/content/chapters'
import { watch } from '@/content/pages/watch'
import { sermons } from '@/content/sermons'
import { site } from '@/content/site'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import FacebookEmbed from '@/components/FacebookEmbed.vue'
import NextChapter from '@/components/NextChapter.vue'
import ServiceTime from '@/components/ServiceTime.vue'
import SplitText from '@/components/SplitText.vue'
import WatchMessages from '@/components/WatchMessages.vue'
import WatchScreen from '@/components/WatchScreen.vue'
import IconArrow from '@/components/icons/IconArrow.vue'
import IconFacebook from '@/components/icons/IconFacebook.vue'

const chapter = chapters.find(c => c.id === 'watch')!
usePageMeta(chapter)

/** While no message is listed, the way to the videos stands right under the introduction, as a button. */
const listed = sermons.length > 0
</script>

<template>
  <!-- Night, with stars. When and where, before anything else. -->
  <ChapterOpening :title="chapter.title" :epigraph="chapter.epigraph" sky="0.02,0.12" tall class="night">
    <span class="way way--side" data-way="94" data-way-s="98.2" aria-hidden="true" />
    <div class="night__go enter-soft">
      <p class="ui night__next"><ServiceTime /></p>
      <ExternalLink :href="watch.live.link.href" class="button"><IconFacebook /> {{ watch.live.link.label }} <IconArrow /></ExternalLink>
    </div>
  </ChapterOpening>

  <!-- A dark room with one lit screen; what to do next stands in the light it throws on the floor. -->
  <section class="room ground ground--torn ground--torn-end" data-tone="night" aria-labelledby="live-heading">
    <span class="way way--a" data-way="81" data-way-s="2.4" aria-hidden="true" />
    <span class="way way--a2" data-way="2.4" aria-hidden="true" />
    <WatchScreen :heading="watch.live.heading" heading-id="live-heading" :image="watch.live.screen.image" :alt="watch.live.screen.alt" />
    <div class="wrap floor">
      <span class="way way--floor" data-way="97" aria-hidden="true" />
      <p class="heading floor__text" data-reveal="rise">{{ watch.live.text }}</p>
      <div class="floor__go" data-reveal="rise">
        <ExternalLink :href="watch.live.link.href" class="button floor__button"><IconFacebook /> {{ watch.live.link.label }} <IconArrow /></ExternalLink>
      </div>
    </div>
    <span class="way way--b" data-way="97" data-way-s="97" aria-hidden="true" />
  </section>

  <!-- Out of the room: wherever this Sunday finds you, the same sky. -->
  <section class="anywhere" data-sky="0.1,0.3" data-tone="night" aria-labelledby="facebook-heading">
    <span class="way way--wide" data-way="0 own" aria-hidden="true" />
    <div class="wrap anywhere__say">
      <span class="way way--say" data-way="97" aria-hidden="true" />
      <SplitText v-for="(v, i) in watch.live.verses" :key="i" as="p" class="heading anywhere__text" :data-ink="i === 0 ? '' : undefined" :text="v" />
    </div>
    <div class="anywhere__gap" aria-hidden="true">
      <span class="way way--c" data-way="94" data-way-s="97" />
      <!-- "You can sing along." -->
      <span class="way way--c2" data-way="81 clef" data-way-s="68 clef:1.4" />
      <!-- narrow screens: back to the edge, clear of the next heading -->
      <span class="way way--c3" data-way="97" />
    </div>
    <div class="wrap page">
      <h2 id="facebook-heading" class="heading page__heading" data-reveal="words"><SplitText :text="watch.facebook.heading" /></h2>
      <FacebookEmbed
        class="page__embed"
        :page-url="site.social.facebook"
        :note="watch.facebook.note"
        :button="watch.facebook.button"
        :iframe-title="watch.facebook.iframeTitle"
        :fallback-label="watch.facebook.fallbackLabel"
      />
      <span class="way way--card" data-way="97" aria-hidden="true" />
      <span class="way way--behind" data-way="82" data-way-s="40" aria-hidden="true" />
    </div>
    <span class="way way--out" data-way="52" aria-hidden="true" />
  </section>

  <!-- Daylight: Sunday is over, the messages are still here. -->
  <section class="again ground ground--torn ground--torn-end" :class="{ 'again--bare': !listed }" data-tone="morning" aria-labelledby="messages-heading">
    <span class="way way--in" data-way="45" aria-hidden="true" />
    <span class="way way--d" data-way="2.4" aria-hidden="true" />
    <div class="wrap">
      <h2 id="messages-heading" class="poster again__heading" data-reveal="words"><SplitText :text="watch.messages.heading" /></h2>
      <p class="lead soft again__intro" data-reveal="rise">{{ watch.messages.intro }}</p>
      <div v-if="listed" class="again__list"><span class="way way--intro" data-way="2.4" aria-hidden="true" /><span class="way way--list" data-way="97" aria-hidden="true" /><WatchMessages /></div>
      <p class="again__all"><ExternalLink :href="watch.messages.allVideos.href" :class="listed ? 'link' : 'button'"><IconFacebook /> {{ watch.messages.allVideos.label }}</ExternalLink></p>
      <!-- narrow screens, without a list: here the line has room to swing across -->
      <div v-if="!listed" class="again__gap" aria-hidden="true"><span class="way way--across" data-way="2.4" /></div>
    </div>
    <span class="way way--e" data-way="2.4" data-way-s="97" aria-hidden="true" />
    <span class="way way--f" data-way="66 pair:0.9" data-way-s="70 eighth:0.9" aria-hidden="true" />
  </section>

  <NextChapter />
</template>

<style scoped>
.way { position: absolute; left: 0; width: 1px; height: 1px; }

/* --- Night --- */
.night__go { margin-block-start: var(--s-6); }
.night__next { margin-block-end: var(--s-4); font-size: var(--t-ui); text-wrap: balance; }
/* The title is as wide as a tablet: the line passes further out, and turns in below the words. */
.night :deep(.opening__way--side) { display: none; }
.way--side { top: 24%; }
@media (max-width: 47.99rem), (max-height: 38rem) { .way--side { top: 0; } } /* where the title begins */
.night :deep(.opening__way--out) { top: 100%; }

/* --- The room --- */
.room { position: relative; overflow-x: clip; padding-block-start: var(--s-7); }
.way--a { top: 12%; }
.way--b { top: 88%; }
.way--a2, .way--floor, .way--wide, .way--say, .way--card, .way--intro, .way--list { display: none; }
.floor { display: grid; gap: var(--s-7); padding-block: var(--s-8) var(--s-9); }
.floor__text { max-width: 11em; }
@media (min-width: 60rem) {
  .floor { grid-template-columns: 1fr auto; align-items: end; }
  .floor__go { margin-inline-end: var(--s-6); }
}

/* --- Anywhere --- */
.anywhere { position: relative; padding-block: 22svh var(--s-9); color: var(--fg); }
.anywhere__text { max-width: min(15em, 90%); line-height: 1.08; font-weight: 520; }
.anywhere__gap { position: relative; height: max(20rem, 38svh); visibility: hidden; }
@media (max-width: 47.99rem) { .anywhere__gap { height: max(20rem, 38svh, 12rem + 24vw); } } /* the clef grows with the page */
.way--c { top: 0; }
.way--c2 { top: 46%; }
.way--c3 { top: calc(46% + 5.3rem + 14.3vw); } /* below the foot of the clef */
.way--behind { top: 82%; }
.way--out { top: calc(100% - var(--s-7)); }
.page { display: grid; gap: var(--s-7); }
.page__heading { max-width: 7em; }
@media (min-width: 60rem) {
  .page { grid-template-columns: 1fr minmax(0, var(--embed-facebook-max)); }
}

/* --- Again --- */
.again { position: relative; padding-block: var(--s-9) 22svh; }
.again__heading { max-width: 8em; }
.again__list { position: relative; }
.way--intro { top: calc(var(--s-8) * -1 - 0.75rem); }
.way--list { top: 2.5rem; }
.again__intro { max-width: 26em; margin-block: var(--s-5) var(--s-8); }
.again__all { margin-block-start: var(--s-7); }
.again--bare .again__intro { margin-block-end: 0; }
.again--bare .again__all { margin-block-start: var(--s-6); }
.again__gap { display: none; position: relative; height: calc(var(--s-8) + 1.5rem); }
.way--across { top: 0.5rem; }
.way--in { top: var(--s-5); }
.way--d { top: var(--s-9); }
.way--e { top: calc(100% - max(20svh, 8.8vw + 5rem)); }
.way--f { top: calc(100% - max(11svh, 8.8vw + 1rem)); } /* its foot stands above the next mark (2rem down in NextChapter), however low the window */
@media (min-width: 48rem) {
  /* room for the line to swing across, above the heading and below the list */
  .again { padding-block: calc(var(--s-9) + var(--s-8)) 34svh; }
  .way--e { top: calc(100% - 28svh); }
  .way--f { top: calc(100% - 17svh); }
  .way--c2 { top: 43%; }
  .way--c3 { display: none; }
}
/* phones: on one side beside the heading, behind the screen, then from side to side between the words */
@media (max-width: 47.99rem) {
  .way--a2, .way--floor, .way--wide, .way--say, .way--card, .way--intro, .way--list { display: block; }
  .way--out, .way--in { display: none; }
  .night :deep(.opening__way--out) { top: calc(100% - clamp(6rem, 17svh, 12rem) + 1rem); }
  .way--a { top: 2.5rem; }
  .way--a2 { top: calc(var(--nav-h) + 13rem); }
  .way--floor { top: calc(var(--s-8) - 1.5rem); }
  .way--wide { left: 24%; top: 5svh; }
  .way--say { top: -1.5rem; }
  .way--card { top: 4rem; }
  .way--b { top: calc(100% - var(--s-9)); }
  .way--behind { top: 92%; }
  .again__intro { margin-block-end: calc(var(--s-8) + 1.5rem); }
  .again__gap { display: block; }
}
/* (a window that is wide for its height: the turn half-way between the two, and not so far across, or it is a sharp point) */
@media (max-width: 47.99rem) and (min-aspect-ratio: 7/10) { .way--wide { left: 42%; top: calc(11svh - var(--s-9) / 2 - 0.75rem); } }
@media (max-width: 47.99rem) and (max-height: 30rem) { .way--wide { left: 66%; } }
</style>
