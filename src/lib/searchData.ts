/**
 * What search engines read about the church: schema.org data (JSON-LD), made only from the church facts
 * (content/site.ts), so it can never say anything else than the pages do. It is data, not script: the
 * Content-Security-Policy needs no hash for it. The services are in searchEvents.ts, a file of its own:
 * Home needs this one, and must not bring the whole calendar into what every page loads.
 */
import { site } from '@/content/site'

/** One name for the church in all of the data, so that everybody knows it is always the same church. */
export const idOf = (origin: string) => ({ '@id': `${origin}/#church` })

export const address = () => ({
  '@type': 'PostalAddress',
  streetAddress: site.address.street,
  addressLocality: site.address.city,
  addressRegion: site.address.region,
  postalCode: site.address.postalCode,
  addressCountry: 'US',
})

/** The website and the church, for the first page. `origin` is the site's own address, without a slash at the end. */
export function churchData(origin: string, page: { description: string; image: string }) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: `${origin}/`,
        name: site.name,
        // In order of preference. The address comes last: Google's own advice, so that it never shows the name of the web host.
        alternateName: [...site.otherNames, new URL(origin).host],
        inLanguage: 'en',
        publisher: idOf(origin),
      },
      {
        // A place to go to, and the people who meet there. No opening hours: by definition it would be closed at all
        // other times. The services are on the Calendar, with a date each.
        '@type': ['Church', 'Organization'],
        ...idOf(origin),
        url: `${origin}/`,
        name: site.name,
        alternateName: site.otherNames,
        description: page.description,
        logo: `${origin}/images/logo/the-way-ink.png`,
        image: page.image,
        address: address(),
        sameAs: [site.social.facebook],
      },
    ],
  }
}
