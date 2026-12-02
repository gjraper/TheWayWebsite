export interface SisterChurch {
  name: string
  /** Service line, written in the church's own language. */
  service: string
  lang?: string
  address?: string
  mapsUrl?: string
  facebookUrl?: string
}

export const sisterChurches: SisterChurch[] = [
  {
    name: '1a Iglesia Apostolica de la Fe en Cristo Jesus',
    service: 'Únete a nosotros los domingos a las 12pm',
    lang: 'es',
    address: '11010 Georgian Dr, Austin, TX 78753',
    mapsUrl: 'https://maps.app.goo.gl/aGM31CTC6gNRK8uFA',
  },
  {
    name: 'New Wine Prayer Ministry International',
    service: 'Join us on Sundays at 10am',
    address: '11010 Georgian Dr, Austin, TX 78753',
    mapsUrl: 'https://maps.app.goo.gl/FmkVEZk5YENj8SJJ7',
    facebookUrl: 'https://www.facebook.com/NewwineprayerministryINT/',
  },
]
