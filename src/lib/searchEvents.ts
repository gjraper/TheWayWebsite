/** What search engines read about the services: schema.org data like searchData.ts, from the calendar (content/events.ts). */
import { fullAddress, site } from '@/content/site'
import { chicagoDateTime, publishedEvents, upcoming, type ChurchEvent } from '@/lib/calendar'
import { address, idOf } from '@/lib/searchData'

const place = (location: string | undefined) =>
  !location || location === fullAddress
    ? { '@type': 'Place', name: site.name, address: address() }
    : { '@type': 'Place', name: location, address: location }

/**
 * The next `count` dates of the calendar as of `today`. Events that are not confirmed are left out; a
 * date that is called off says so. What is streamed as well is told as both: a place and an address online.
 */
export function eventsData(origin: string, events: readonly ChurchEvent[], today: string, count: number) {
  return upcoming(publishedEvents(events), today, count).map(({ event, date, cancelled }) => {
    const timed = !event.allDay && !!event.start
    const streamed = event.url === site.service.online.url
    const here = place(event.location)
    return {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: event.title,
      startDate: timed ? chicagoDateTime(date, event.start!) : date,
      ...(timed && event.end ? { endDate: chicagoDateTime(date, event.end) } : {}),
      ...(event.description ? { description: event.description } : {}),
      eventAttendanceMode: `https://schema.org/${streamed ? 'Mixed' : 'Offline'}EventAttendanceMode`,
      eventStatus: `https://schema.org/${cancelled ? 'EventCancelled' : 'EventScheduled'}`,
      location: streamed ? [here, { '@type': 'VirtualLocation', url: event.url }] : here,
      organizer: { '@type': 'Organization', ...idOf(origin), name: site.name, url: `${origin}/` },
    }
  })
}
