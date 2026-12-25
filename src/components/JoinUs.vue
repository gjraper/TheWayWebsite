<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { joinUs } from '@/content/pages/home'
import { fullAddress, site } from '@/content/site'
import { useNextService } from '@/composables/useNextService'
import ExternalLink from './ExternalLink.vue'
import IconArrow from './icons/IconArrow.vue'
import SplitText from './SplitText.vue'

/** Nine o'clock: the sky is clear and the invitation stands. The line passes under it on its way to the end. */

/** “This Sunday” in the heading is staff's own wording: if it is called off, that has to stand beside it. */
const { notice } = useNextService()
</script>

<template>
  <section class="join section" data-sky="0.7,1" data-tone="morning" aria-labelledby="join-heading">
    <span class="join__way" data-way="94,0" data-way-s="0 own" aria-hidden="true" />
    <span class="join__way join__way--in" data-way="97" aria-hidden="true" />
    <div class="wrap join__in">
      <SplitText as="h2" id="join-heading" class="poster poster--l join__title" data-reveal="words" :text="joinUs.heading" />
      <div class="join__body" data-reveal="rise">
        <p class="lead">{{ joinUs.text }}</p>
        <p class="join__where ui"><strong v-if="notice" class="join__off">{{ notice }}</strong>{{ site.service.timeLabel }}<br><ExternalLink :href="site.address.mapsUrl">{{ fullAddress }}</ExternalLink></p>
        <p class="actions">
          <ExternalLink :href="site.address.mapsUrl" class="button">{{ joinUs.cta }} <IconArrow /></ExternalLink>
          <RouterLink :to="joinUs.visitLink.to" class="link">{{ joinUs.visitLink.label }}</RouterLink>
        </p>
      </div>
    </div>
    <span class="join__way join__way--turn" data-way="93" data-way-s="96" aria-hidden="true" />
    <span class="join__way join__way--under" data-way="52" data-way-s="0 own" aria-hidden="true" />
  </section>
</template>

<style scoped>
.join { --foot: max(28svh, 11rem); min-height: 112svh; color: var(--fg); padding-block: clamp(8rem, 22svh, 15rem) var(--foot); }
.join__in { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-7); }
.join__title { max-width: 10ch; }
/* Break by sense: keep the last two words ("This Sunday") on one line. */
.join__title :deep(.w:nth-last-child(3)) { margin-inline-end: 1em; }
.join__body { max-width: 30rem; overflow-wrap: break-word; } /* (“nondenominational” in very large reader font sizes) */
.join__where { margin-block: var(--s-5) var(--s-6); font-size: var(--t-ui); }
.join__off { display: block; margin-block-end: var(--s-2); }
.join__where a { display: inline-block; padding-block: 0.35em 1.15em; margin-block: 0 -1.15em; outline-offset: 2px; }
.join__way { position: absolute; top: 0; left: 0; width: 1px; height: 1px; }
.join__way--turn { top: 62%; }
.join__way--under { top: calc(100% - 17svh); }
@media (min-width: 48rem) { .join__way--in { display: none; } }
/* phones: the text ends before the line */
@media (max-width: 25.49rem) { .join__body > .lead { padding-inline-end: var(--s-3); } }
@media (min-width: 25.5rem) and (max-width: 47.99rem) { .join__body { padding-inline-end: var(--s-4); } }
/* phones: down the edge past the links, which may stand side by side, and across below them */
@media (max-width: 47.99rem) {
  .join__way:not([class*='--']) { left: 28%; top: 1.5rem; }
  .join__way--in { top: calc(clamp(8rem, 22svh, 15rem) - 1.5rem); }
  .join__way--turn { top: calc(100% - var(--foot)); }
  .join__way--under { left: 24%; top: calc(100% - var(--foot) / 2); }
}
/* a window that is wide for its height: not so far across, or the turn there is a sharp point */
@media (max-width: 47.99rem) and (min-aspect-ratio: 7/10) { .join__way:not([class*='--']), .join__way--under { left: 42%; } }
@media (max-width: 47.99rem) and (max-height: 30rem) { .join__way--under { left: 58%; } }
</style>
