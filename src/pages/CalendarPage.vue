<script lang="ts">
import { warmFormatters } from '@/lib/calendar'

// Runs once when this lazy chunk is loaded (idle-time prefetch, see router/routes.ts), so the
// slow Intl formatter construction never lands inside a page turn.
warmFormatters()
</script>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useHead } from '@unhead/vue'
import { chapters } from '@/content/chapters'
import { calendarPage } from '@/content/pages/calendar'
import { events } from '@/content/events'
import { fullAddress, site } from '@/content/site'
import {
  addMonths,
  chicagoDateTime,
  FEED_PATH,
  formatDayLabel,
  formatMonth,
  formatTimeRange,
  icsPath,
  localDate,
  parseDate,
  publishedEvents,
  upcoming,
  type Occurrence,
} from '@/lib/calendar'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import Verse from '@/components/Verse.vue'
import MonthGrid from '@/components/MonthGrid.vue'
import IconCalendar from '@/components/icons/IconCalendar.vue'
import IconPin from '@/components/icons/IconPin.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

const chapter = chapters.find(c => c.id === 'calendar')!
usePageMeta(chapter)

/** How many occurrences the Upcoming list (and the Event JSON-LD) shows. */
const UPCOMING_COUNT = 10

/*
 * Hydration: the server renders the month of the build (__BUILD_DATE__, Central Time) and the
 * client hydrates from the same constant, so the markup matches. Only in onMounted do we switch
 * to the visitor's own date. Never call `new Date()` during setup or render.
 */
const today = ref(__BUILD_DATE__)
const start = parseDate(__BUILD_DATE__)
const view = ref({ year: start.year, month: start.month })
const webcalHref = ref('')

onMounted(() => {
  const now = localDate()
  if (now !== today.value) {
    const { year, month } = parseDate(now)
    today.value = now
    view.value = { year, month }
  }
  webcalHref.value = `webcal://${window.location.host}${FEED_PATH}`
})

const monthLabel = computed(() => formatMonth(view.value.year, view.value.month))
const shift = (delta: number) => { view.value = addMonths(view.value.year, view.value.month, delta) }
const goToday = () => {
  const { year, month } = parseDate(today.value)
  view.value = { year, month }
}

/** Show the year only when it isn't the current one. */
function dateLabel(date: string): string {
  return formatDayLabel(date, date.slice(0, 4) !== today.value.slice(0, 4))
}

const list = computed(() => {
  // Show a recurring event's blurb only on its first appearance in the list.
  const seen = new Set<string>()
  return upcoming(events, today.value, UPCOMING_COUNT).map((o: Occurrence) => ({
    key: `${o.event.id}:${o.date}`,
    date: o.date,
    dateLabel: dateLabel(o.date),
    time: formatTimeRange(o.event) || calendarPage.upcoming.allDayLabel,
    event: o.event,
    category: o.event.category ? calendarPage.categories[o.event.category] : '',
    /** Drafts have no .ics file (see calendarFiles) — they get the "to be confirmed" label instead. */
    href: o.event.draft ? '' : icsPath(o.event.id),
    /** Only when it differs from the church's own address (which is everywhere else on the site). */
    location: o.event.location && o.event.location !== fullAddress ? o.event.location : '',
    description: seen.has(o.event.id) ? '' : (seen.add(o.event.id), o.event.description ?? ''),
  }))
})

/* SEO: schema.org Event data for the upcoming occurrences as of the build (static, so the
   server and client heads agree). JSON-LD is data, not script: no CSP hash needed. */
const place = (location: string | undefined) =>
  !location || location === fullAddress
    ? {
        '@type': 'Place',
        name: site.name,
        address: {
          '@type': 'PostalAddress',
          streetAddress: site.address.street,
          addressLocality: site.address.city,
          addressRegion: site.address.region,
          postalCode: site.address.postalCode,
          addressCountry: 'US',
        },
      }
    : { '@type': 'Place', name: location, address: location }

// Draft (unconfirmed) events are never published to search engines.
const jsonLd = upcoming(publishedEvents(events), __BUILD_DATE__, UPCOMING_COUNT).map(({ event, date }) => {
  const timed = !event.allDay && !!event.start
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: timed ? chicagoDateTime(date, event.start!) : date,
    ...(timed && event.end ? { endDate: chicagoDateTime(date, event.end) } : {}),
    ...(event.description ? { description: event.description } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: place(event.location),
    organizer: { '@type': 'Organization', name: site.name },
  }
})

useHead({
  script: [{ type: 'application/ld+json', key: 'calendar-events', textContent: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }],
})
</script>

<template>
  <div class="calendar">
    <ChapterOpening :numeral="chapter.numeral" :title="chapter.title" :epigraph="chapter.epigraph" />

    <div class="prose calendar__intro">
      <Verse drop-cap>{{ calendarPage.intro }}</Verse>
    </div>

    <section class="section month" aria-labelledby="month-heading">
      <div class="month__bar">
        <button type="button" class="month__nav" :aria-label="calendarPage.month.prevLabel" @click="shift(-1)">
          <IconArrow dir="left" />
        </button>
        <h2 id="month-heading" class="month__title" aria-live="polite">{{ monthLabel }}</h2>
        <button type="button" class="month__nav" :aria-label="calendarPage.month.nextLabel" @click="shift(1)">
          <IconArrow />
        </button>
        <button type="button" class="text-link month__today" @click="goToday">{{ calendarPage.month.todayLabel }}</button>
      </div>
      <MonthGrid
        :year="view.year"
        :month="view.month"
        :today="today"
        :events="events"
        :weekdays="calendarPage.weekdays"
        labelledby="month-heading"
      />
      <p class="month__legend">{{ calendarPage.month.legend }}</p>
    </section>

    <span class="fleuron" aria-hidden="true">❦</span>

    <section class="section" aria-labelledby="upcoming-heading">
      <h2 id="upcoming-heading" class="section-heading">{{ calendarPage.upcoming.heading }}</h2>
      <ol v-if="list.length" class="upcoming">
        <li v-for="item in list" :key="item.key" class="upcoming__item" :class="{ 'is-red': item.event.category === 'special' || item.event.category === 'worship' }">
          <p class="upcoming__when">
            <time class="label upcoming__date" :datetime="item.date">{{ item.dateLabel }}</time>
            <span class="upcoming__time">{{ item.time }}</span>
          </p>
          <div class="upcoming__body">
            <h3 class="upcoming__title">{{ item.event.title }}</h3>
            <p v-if="item.category" class="label upcoming__category">{{ item.category }}</p>
            <p v-if="item.location" class="upcoming__location"><IconPin /> {{ item.location }}</p>
            <p v-if="item.description" class="upcoming__description">{{ item.description }}</p>
          </div>
          <a v-if="item.href" :href="item.href" class="text-link upcoming__add">
            <IconCalendar /> {{ calendarPage.upcoming.addLabel }}<span class="visually-hidden">: {{ item.event.title }}, {{ item.dateLabel }}</span>
          </a>
          <p v-else class="label upcoming__draft">{{ calendarPage.upcoming.draftLabel }}</p>
        </li>
      </ol>
      <p v-else class="upcoming__empty">{{ calendarPage.upcoming.empty }}</p>
      <p class="calendar__note">{{ calendarPage.timezoneNote }}</p>
    </section>

    <section class="section subscribe" aria-labelledby="subscribe-heading">
      <h2 id="subscribe-heading" class="section-heading">{{ calendarPage.subscribe.heading }}</h2>
      <div class="prose">
        <Verse>{{ calendarPage.subscribe.text }}</Verse>
      </div>
      <p class="subscribe__links">
        <a v-if="webcalHref" :href="webcalHref" class="button"><IconCalendar /> {{ calendarPage.subscribe.webcalLabel }}</a>
        <a :href="FEED_PATH" class="text-link">{{ calendarPage.subscribe.fileLabel }}</a>
      </p>
    </section>
  </div>
</template>

<style scoped>
.calendar__intro { margin-inline: auto; margin-block-end: var(--space-2xl); }

/* Month heading with the turn buttons either side, like a printed almanac. */
.month__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs) var(--space-m);
  margin-block-end: var(--space-m);
}
.month__title {
  min-width: 11ch;
  text-align: center;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-3);
  line-height: 1.1;
  color: var(--ink);
}
.month__nav {
  display: inline-grid;
  place-items: center;
  width: var(--space-l);
  aspect-ratio: 1;
  font-family: var(--font-display);
  font-size: var(--step-1);
  color: var(--rubric);
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px var(--rule-strong);
  transition: background 0.2s var(--ease-out);
}
.month__nav:hover { background: var(--paper-shade); }
.month__today { flex-basis: 100%; justify-content: center; border-bottom: 0; }
@media (min-width: 640px) {
  .month__today { flex-basis: auto; }
}
.month__legend {
  margin-block-start: var(--space-s);
  font-size: var(--step--1);
  font-style: italic;
  color: var(--ink-muted);
  text-align: center;
}

/* Upcoming — the primary view on phones. */
.upcoming {
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 1px solid var(--rule);
}
.upcoming__item {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-2xs) var(--space-m);
  padding-block: var(--space-s);
  border-bottom: 1px solid var(--rule);
}
@media (min-width: 640px) {
  .upcoming__item {
    grid-template-columns: var(--col-date) 1fr auto;
    align-items: baseline;
  }
}
.upcoming__when { display: grid; gap: var(--space-3xs); }
.upcoming__date { color: var(--ink-soft); }
.is-red .upcoming__date { color: var(--rubric); }
.upcoming__time { font-size: var(--step--1); color: var(--ink-muted); font-variant-numeric: lining-nums; }
.upcoming__title {
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--step-2);
  line-height: 1.15;
}
.upcoming__category { margin-block-start: var(--space-3xs); }
.upcoming__location {
  display: flex;
  align-items: baseline;
  gap: 0.4em;
  margin-block-start: var(--space-3xs);
  font-size: var(--step--1);
  color: var(--ink-muted);
}
.upcoming__description { margin-block-start: var(--space-2xs); font-style: italic; color: var(--ink-soft); max-width: var(--measure); }
.upcoming__add { justify-self: start; white-space: nowrap; }
.upcoming__draft { justify-self: start; white-space: nowrap; }
.upcoming__empty { font-style: italic; color: var(--ink-soft); }

.subscribe__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-s) var(--space-l);
  margin-block-start: var(--space-l);
}
.calendar__note { margin-block-start: var(--space-s); font-size: var(--step--1); font-style: italic; color: var(--ink-muted); }
</style>
