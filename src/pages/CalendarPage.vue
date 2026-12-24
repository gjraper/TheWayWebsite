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
import { ui } from '@/content/ui'
import {
  addMonths,
  chicagoDateTime,
  FEED_PATH,
  formatDayLabel,
  formatMonth,
  formatTimeRange,
  icsPath,
  localDate,
  monthGrid,
  parseDate,
  publishedEvents,
  upcoming,
  type Occurrence,
} from '@/lib/calendar'
import { usePageMeta } from '@/composables/usePageMeta'
import ChapterOpening from '@/components/ChapterOpening.vue'
import CalendarMonthKey from '@/components/CalendarMonthKey.vue'
import CalendarNext from '@/components/CalendarNext.vue'
import ExternalLink from '@/components/ExternalLink.vue'
import MonthGrid from '@/components/MonthGrid.vue'
import NextChapter from '@/components/NextChapter.vue'
import SplitText from '@/components/SplitText.vue'
import IconCalendar from '@/components/icons/IconCalendar.vue'
import IconPin from '@/components/icons/IconPin.vue'
import IconArrow from '@/components/icons/IconArrow.vue'

const chapter = chapters.find(c => c.id === 'calendar')!
usePageMeta(chapter)

/** The legend explains the open dot only while something on the calendar is not confirmed yet. */
const hasDrafts = events.some(e => e.draft)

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
/** Weeks at the foot of the six-week table that hold no day of this month (they are left blank). */
const spareWeeks = computed(() => monthGrid(view.value.year, view.value.month, 6).filter(w => !w.some(d => d.inMonth)).length)

/**
 * The reader turned the month: which way (so the words roll that way), how often (0 = never, so
 * nothing plays on load) and the name that is leaving. CSS does the moving.
 */
const turned = ref({ count: 0, dir: 1, leaving: '' })
function show(next: { year: number; month: number }) {
  const delta = (next.year - view.value.year) * 12 + next.month - view.value.month
  if (!delta) return
  turned.value = { count: turned.value.count + 1, dir: Math.sign(delta), leaving: monthLabel.value }
  view.value = next
}
const shift = (delta: number) => show(addMonths(view.value.year, view.value.month, delta))
const goToday = () => {
  const { year, month } = parseDate(today.value)
  show({ year, month })
}

/** Show the year only when it isn't the current one. */
function dateLabel(date: string): string {
  return formatDayLabel(date, date.slice(0, 4) !== today.value.slice(0, 4))
}
/** "Sunday, January 3, 2027" → the pieces of the big date. */
function dateParts(date: string) {
  const [weekday = '', monthDay = '', year = ''] = dateLabel(date).split(', ')
  return { day: String(parseDate(date).day), weekday, month: monthDay.split(' ')[0]!, year }
}

const list = computed(() => {
  // A recurring event is introduced once, in full; after that it is a quiet line with its date.
  // A called-off date keeps its place, crossed out, but is not how an event is introduced.
  const seen = new Set<string>()
  // The year is printed where it turns, not on every row after it.
  let year = today.value.slice(0, 4)
  const turnOfYear = (date: string) => date.slice(0, 4) !== year && !!(year = date.slice(0, 4))
  return upcoming(events, today.value, UPCOMING_COUNT).map((o: Occurrence) => ({
    off: !!o.cancelled,
    key: `${o.event.id}:${o.date}`,
    date: o.date,
    dateLabel: dateLabel(o.date),
    ...dateParts(o.date),
    showYear: turnOfYear(o.date),
    again: seen.has(o.event.id) || (!!o.cancelled && !!o.event.repeat),
    time: formatTimeRange(o.event) || calendarPage.upcoming.allDayLabel,
    event: o.event,
    /** Said only when the title doesn't already say it ("Prayer Night" needs no "Prayer"). */
    category: o.event.category && !o.event.title.includes(calendarPage.categories[o.event.category]) ? calendarPage.categories[o.event.category] : '',
    red: !o.cancelled && (o.event.category === 'worship' || o.event.category === 'special'),
    /** Drafts have no .ics file (see calendarFiles) — they get the "to be confirmed" label instead. Nobody saves a called-off date. */
    href: o.event.draft || o.cancelled ? '' : icsPath(o.event.id),
    /** Only when it differs from the church's own address (which is everywhere else on the site). */
    location: o.event.location && o.event.location !== fullAddress ? o.event.location : '',
    description: o.cancelled || seen.has(o.event.id) ? '' : (seen.add(o.event.id), o.event.description ?? ''),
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

// Draft (unconfirmed) events are never published to search engines; a called-off date says that it is off.
const jsonLd = upcoming(publishedEvents(events), __BUILD_DATE__, UPCOMING_COUNT).map(({ event, date, cancelled }) => {
  const timed = !event.allDay && !!event.start
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: timed ? chicagoDateTime(date, event.start!) : date,
    ...(timed && event.end ? { endDate: chicagoDateTime(date, event.end) } : {}),
    ...(event.description ? { description: event.description } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: `https://schema.org/${cancelled ? 'EventCancelled' : 'EventScheduled'}`,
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
    <ChapterOpening class="calendar__opening" :title="chapter.title" :epigraph="chapter.epigraph" sky="0.26,0.36">
      <CalendarNext />
    </ChapterOpening>

    <!-- Every Sunday stands left of the line, the rest of the week right of it. -->
    <section class="month ground ground--torn" data-tone="morning" aria-labelledby="month-heading" :style="{ '--dir': turned.dir, '--spare': spareWeeks }">
      <span class="way way--in" data-way="62" data-way-s="84" aria-hidden="true" />
      <div class="wrap">
        <div class="month__bar" :class="{ 'is-turned': turned.count }">
          <div class="month__poster">
            <h2 id="month-heading" class="poster month__title" aria-live="polite"><SplitText :key="monthLabel" :text="monthLabel" /></h2>
            <SplitText
              v-if="turned.leaving"
              :key="turned.count"
              class="poster month__title month__title--leaving"
              aria-hidden="true"
              :text="turned.leaving"
              @animationend="turned.leaving = ''"
            />
          </div>
          <div class="month__controls">
            <button type="button" class="button month__nav" :aria-label="calendarPage.month.prevLabel" @click="shift(-1)"><IconArrow dir="left" /></button>
            <button type="button" class="button month__nav" :aria-label="calendarPage.month.nextLabel" @click="shift(1)"><IconArrow /></button>
            <button type="button" class="link month__today" @click="goToday">{{ calendarPage.month.todayLabel }}</button>
          </div>
        </div>
        <MonthGrid
          :year="view.year"
          :month="view.month"
          :today="today"
          :events="events"
          :weekdays="calendarPage.weekdays"
          :draft-label="calendarPage.upcoming.draftLabel"
          :cancelled-label="ui.cancelled"
          :ripple="turned.count > 0"
          labelledby="month-heading"
        />
        <div class="month__foot">
          <CalendarMonthKey :year="view.year" :month="view.month" :events="events" />
          <p class="month__legend ui soft">
            <span>{{ calendarPage.month.legend }}</span>
            <span v-if="hasDrafts" class="month__draft">{{ calendarPage.upcoming.draftLabel }}</span>
          </p>
        </div>
        <span class="spine spine--top" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--in" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--mid" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--out" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--end" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
      </div>
    </section>

    <section class="upcoming ground" data-tone="morning" aria-labelledby="upcoming-heading">
      <div class="wrap">
        <div class="upcoming__head">
          <h2 id="upcoming-heading" class="poster" data-reveal="words"><SplitText :text="calendarPage.upcoming.heading" /></h2>
          <p class="lead upcoming__intro">{{ calendarPage.intro }}</p>
          <p class="ui upcoming__where"><ExternalLink :href="site.address.mapsUrl">{{ fullAddress }}</ExternalLink></p>
        </div>
        <ol v-if="list.length" class="upcoming__list">
          <li v-for="item in list" :key="item.key" class="upcoming__item" :class="{ 'is-red': item.red, 'is-again': item.again, 'is-off': item.off }">
            <p class="upcoming__when">
              <time class="visually-hidden" :datetime="item.date">{{ item.dateLabel }}</time>
              <SplitText class="upcoming__day" aria-hidden="true" data-reveal="words" :text="item.day" />
              <span class="upcoming__date ui" aria-hidden="true">
                <span>{{ item.weekday.slice(0, 3) }}<i>{{ item.weekday.slice(3) }}</i></span><span>{{ item.month.slice(0, 3) }}<i>{{ item.month.slice(3) }}</i></span><span v-if="item.showYear">{{ item.year }}</span>
              </span>
            </p>
            <div class="upcoming__body">
              <h3 v-if="item.off" class="heading heading--m"><s>{{ item.event.title }}</s> {{ ui.cancelled }}</h3>
              <h3 v-else class="heading heading--m">{{ item.event.title }}</h3>
              <p class="upcoming__facts ui">
                <component :is="item.off ? 's' : 'span'">{{ item.time }}</component>
                <span v-if="item.category" class="upcoming__category">{{ item.category }}</span>
                <span v-if="item.location" class="upcoming__location"><IconPin /> {{ item.location }}</span>
              </p>
              <p v-if="item.description" class="soft upcoming__description">{{ item.description }}</p>
            </div>
            <a v-if="item.href" :href="item.href" class="link upcoming__add">
              <IconCalendar /> {{ calendarPage.upcoming.addLabel }}<span class="visually-hidden">: {{ item.event.title }}, {{ item.dateLabel }}</span>
            </a>
            <p v-else-if="!item.off" class="ui soft upcoming__draft">{{ calendarPage.upcoming.draftLabel }}</p>
          </li>
        </ol>
        <p v-else class="lead upcoming__empty">{{ calendarPage.upcoming.empty }}</p>
        <p class="ui soft upcoming__note">{{ calendarPage.timezoneNote }}</p>
        <span class="spine spine--top" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--in" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--mid" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--out" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
        <span class="spine spine--end" data-way="40 own" data-way-s="20 own" aria-hidden="true" />
      </div>
    </section>

    <section class="subscribe ground ground--torn-end" data-tone="morning" aria-labelledby="subscribe-heading">
      <div class="wrap"><div class="subscribe__in">
        <h2 id="subscribe-heading" class="heading subscribe__heading" data-reveal="words"><SplitText :text="calendarPage.subscribe.heading" /></h2>
        <p class="lead subscribe__text">{{ calendarPage.subscribe.text }}</p>
        <p class="actions subscribe__links">
          <a v-if="webcalHref" :href="webcalHref" class="button"><IconCalendar /> {{ calendarPage.subscribe.webcalLabel }}</a>
          <a :href="FEED_PATH" class="link">{{ calendarPage.subscribe.fileLabel }}</a>
        </p>
      </div></div>
      <span class="way way--turn" data-way="84 half:0.9" data-way-s="97" aria-hidden="true" />
      <span class="way way--out" data-way="89" data-way-s="97" aria-hidden="true" />
    </section>

    <NextChapter />
  </div>
</template>

<style scoped>
/*
 * One measure for the whole page: Sundays and dates stand in the first column (--sun), the line
 * runs down the empty channel beside it (--spine), everything else hangs to the right of that.
 * --mon and --spine-in-mon are the same channel seen from inside the table (it opens Monday).
 */
.calendar {
  /* a called-off date: a small cross instead of the dot */
  --cross: linear-gradient(45deg, transparent 41%, currentColor 41% 59%, transparent 59%), linear-gradient(-45deg, transparent 41%, currentColor 41% 59%, transparent 59%);
  --sun: 18%;
  --spine: 9%;
  --mon: 21.1667%;
  --spine-in-mon: 42.5%;
  --right: calc(var(--sun) + var(--spine));
  --week: 3.6rem; /* the height of one week of the table */
}
@media (min-width: 48rem) {
  .calendar { --sun: 20%; --spine: 8%; --mon: 20%; --spine-in-mon: 40%; --week: 9.25rem; }
}
@media (min-width: 60rem) {
  .calendar { --sun: 19%; --spine: 6%; --mon: 18.5%; --spine-in-mon: 32.4%; --week: clamp(7.5rem, 14svh, 8.75rem); }
}
.spine { position: absolute; left: var(--sun); width: var(--spine); height: 1px; }
.way { position: absolute; left: 0; width: 1px; height: 1px; }

.calendar .calendar__opening { --foot: 5.5rem; padding-block: 11.5rem var(--foot); min-height: 0; }
/* On phones the paper begins below the city, as in the other chapters (by itself this sky would end at 33rem + 29.5vw, in many windows between the roofs). */
@media (max-width: 47.99rem) {
  .calendar .calendar__opening { --land: max(0px, var(--sky) * var(--horizon) + 4.5rem - 33rem - 29.5vw); --foot: calc(5.5rem + var(--land)); }
}
@media (min-width: 60rem) {
  /* (in a low window the line still passes over the date) */
  .calendar .calendar__opening { --foot: max(18.5svh, 7rem); min-height: max(88svh, 38rem); }
}
/* On phones and in low windows the words under the date stand where the sunrise is brightest: a thin bank of night lies behind them, from side to side. */
@media (max-width: 47.99rem), (max-height: 48rem) {
  .calendar .calendar__opening {
    --bank: color-mix(in oklab, var(--night) 33%, transparent);
    background: linear-gradient(to top, transparent calc(var(--foot) - 3.5rem), var(--bank) calc(var(--foot) - 0.5rem), var(--bank) calc(var(--foot) + 6rem), transparent calc(var(--foot) + 10rem));
  }
}

/* With "No service this Sunday" the words reach down over the sunrise on a phone: a bank of night stands behind them. */
@media (max-width: 47.99rem) { .calendar__opening:has(.next__off) { background: var(--bank-calm); } }
/* On a tablet they make the sky taller, and the line hangs lower: the title makes room for it. */
@media (min-width: 48rem) and (max-width: 59.99rem) { .calendar .calendar__opening:has(.next__off) { padding-block-start: 14.5rem; } }
/* two lines on every phone: the line comes down where one long line would end */
@media (max-width: 47.99rem) { .calendar__opening :deep(.opening__epigraph) { max-width: 15em; } }

/* --- The month --- */
.month { position: relative; padding-block: 8.5rem calc(var(--s-5) + var(--spare) * var(--week)); }
.way--in { top: 1.6rem; }
.month__bar { margin-block-end: var(--s-6); padding-inline-start: var(--right); }
.month__poster { position: relative; }
.month__title { margin-inline-start: -0.04em; }
.month__title :deep(.w:nth-child(2)) { font-size: var(--h-s); letter-spacing: -0.02em; line-height: 1; color: var(--fg-soft); vertical-align: baseline; }
@media (max-width: 59.99rem) { .month__title :deep(.w:nth-child(2)) { display: block; margin-block-start: calc(0.35em - var(--tail)); margin-inline-start: 0.1em; } }
.month__title--leaving { display: none; position: absolute; inset: 0 auto auto 0; }
.month__controls { display: flex; align-items: center; gap: var(--s-3); margin-block-start: var(--s-5); }
.month__nav { width: 3.5rem; justify-content: center; padding: 0; font-size: var(--h-s); }
.month__today { margin-inline-start: var(--s-3); }
/* The words stand right under the last real week; what they leave is given back below, so the
   page keeps its height when the reader turns the month. */
.month__foot { display: grid; gap: var(--s-5); padding-inline-start: var(--right); margin-block-start: calc(var(--s-5) - var(--spare) * var(--week)); }
.month__legend, .upcoming__note, .upcoming__where { text-wrap: balance; }
.month__legend { display: flex; flex-wrap: wrap; gap: var(--s-2) var(--s-6); }
.month__draft::before { content: ''; display: inline-block; width: 0.5rem; height: 0.5rem; margin-inline-end: 0.55em; border: 1.5px solid currentColor; border-radius: 50%; }
.spine--top { top: 0; }
/* over the first letter of the month's name, which grows with the window */
@media (min-width: 48rem) and (max-width: 63.99rem) { .month .spine--top { top: -1.5rem; } }
.spine--in { top: 9rem; }
.spine--mid { top: 50%; }
.spine--out { top: calc(100% - 9rem); }
.spine--end { top: 100%; }
/* past the last words before it turns */
.upcoming .spine--end { top: calc(100% + 0.9rem); }
/* On the smallest phones a date like "24" reaches far into the channel: the line keeps to the middle of what is left. */
@media (max-width: 21.99rem) { .upcoming .spine { margin-inline-start: 0.25rem; } }
/* In a narrow window the channel is slim, and the line swings out towards the great word beside it. */
@media (min-width: 60rem) and (max-width: 70rem) {
  .month .spine { margin-inline-start: -0.6rem; }
  .upcoming :is(.spine--top, .spine--in) { margin-inline-start: -1.1rem; }
}
@media (min-width: 48rem) {
  /* The controls stand over the Sundays, the name over the week. */
  .month__bar { display: grid; grid-template-columns: var(--right) 1fr; align-items: end; padding: 0; margin-block-end: var(--s-7); }
  .month__poster { grid-area: 1 / 2; }
  .month__title { white-space: nowrap; margin-inline-start: 0; font-size: var(--x-l); line-height: 0.88; letter-spacing: -0.045em; }
  .month__title :deep(.w:nth-child(2)) { margin-block-start: calc(0.6em - var(--tail)); }
  .month__controls { grid-area: 1 / 1; flex-wrap: wrap; max-width: 72%; margin: 0; } /* "Today" below the arrows: beside them it would reach the line */
  .month__today { margin: 0; }
}
@media (min-width: 60rem) { .month__controls { max-width: 76%; } .month__nav { width: 4.5rem; min-height: 4.5rem; } }

/* A new month: the old name rolls out as the new one rolls in, and the days follow in date order. */
[data-motion='full'] .is-turned .month__title :deep(.w > span) { animation: month-in 440ms calc(var(--i) * 40ms) var(--ease-out) backwards; }
[data-motion='full'] .is-turned .month__title--leaving { display: block; }
[data-motion='full'] .is-turned .month__title--leaving :deep(.w > span) { animation: month-out 300ms var(--ease-out) forwards; }
@keyframes month-in { from { transform: translateY(calc(118% * var(--dir))); } }
@keyframes month-out { to { transform: translateY(calc(-118% * var(--dir))); } }

/* --- Upcoming --- */
.upcoming { position: relative; padding-block: var(--s-8) 0; }
.upcoming__head { display: grid; gap: var(--s-5); padding-inline-start: var(--right); margin-block-end: var(--s-7); }
.upcoming__where { font-size: var(--t-ui); }
.upcoming__where a { display: inline-block; padding-block: 0.6em; }
.upcoming__intro { max-width: 32em; margin-block-start: var(--s-3); }
.upcoming__list { list-style: none; padding: 0; }
.upcoming__item {
  position: relative;
  display: grid;
  grid-template-columns: var(--right) minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  padding-block: var(--s-5) var(--s-6);
}
.upcoming__item::before { content: ''; position: absolute; inset: 0 0 auto var(--right); height: 1px; background: var(--rule); }
.upcoming__when { grid-row: 1 / span 2; }
.upcoming__day {
  display: block;
  font-family: var(--font-display);
  font-variation-settings: var(--flare);
  font-size: var(--h-l);
  font-weight: 580;
  line-height: 0.95;
  letter-spacing: -0.04em;
}
.is-red .upcoming__day { color: var(--accent); }
.is-off :is(.upcoming__day, s, .upcoming__category, .upcoming__location) { color: var(--fg-soft); }
.is-off s { text-decoration-thickness: 0.07em; }
.is-again { padding-block: var(--s-4) var(--s-5); }
.is-again .upcoming__day { font-size: var(--h-m); }
.is-again .heading { font-size: var(--h-s); line-height: 1.15; }
.is-again .upcoming__facts { margin-block-start: var(--s-1); }
.upcoming__date { display: grid; color: var(--fg-soft); }
.upcoming__date i { font-style: normal; }
@media (max-width: 69.99rem) { .upcoming__date i { display: none; } }
.upcoming__facts { display: flex; flex-wrap: wrap; gap: var(--s-1) var(--s-5); margin-block-start: var(--s-3); font-size: var(--t-ui); }
.upcoming__category { color: var(--fg-soft); }
.upcoming__location :deep(svg) { display: inline; vertical-align: -0.12em; }
.upcoming__description { max-width: var(--measure); margin-block-start: var(--s-3); }
.upcoming__add, .upcoming__draft { grid-column: 2; justify-self: start; margin-block-start: var(--s-3); }
.upcoming__empty, .upcoming__note { padding-inline-start: var(--right); }
.upcoming__note { margin-block-start: var(--s-4); }
@media (min-width: 48rem) {
  .upcoming__item { grid-template-columns: var(--right) minmax(0, 1fr) auto; column-gap: 0; }
  .upcoming__when { display: flex; gap: var(--s-3); align-items: flex-start; }
  .upcoming__date { padding-block-start: 0.35rem; }
  .upcoming__add, .upcoming__draft { grid-column: 3; margin: 0 0 0 var(--s-6); }
  .upcoming__draft { display: flex; align-items: center; min-height: var(--touch); }
  .upcoming__add, .upcoming__draft { align-self: start; min-height: max(var(--touch), var(--h-m) * 1.04); }
  .is-again .upcoming__add, .is-again .upcoming__draft { min-height: var(--touch); margin-block-start: -0.3rem; }
}

/* --- Subscribe --- */
.way--turn { top: max(24%, 10rem); }
.subscribe { position: relative; padding-block: var(--s-9); }
.subscribe__in { padding-inline-start: var(--right); }
.subscribe__heading { max-width: 9em; }
.subscribe__text { max-width: 26em; margin-block: var(--s-5) var(--s-6); }
@media (min-width: 48rem) and (max-width: 89.99rem) {
  /* leaves the note its room */
  .subscribe__text { max-width: 19em; }
  .subscribe__links { flex-direction: column; align-items: flex-start; }
}
@media (max-width: 47.99rem) {
  .way--turn { top: 4.1rem; }
  .subscribe { padding-block-start: 9rem; }
  /* two lines long here: an underline that can wrap */
  .subscribe__links .link { background: none; text-decoration: underline; }
}
.way--out { top: 90%; }
</style>
