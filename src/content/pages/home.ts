export const home = {
  titlePage: {
    kicker: 'Praise & Worship',
    place: 'Austin · Texas',
    welcome: 'All are welcome here.',
  },
  plate: {
    image: 'stage',
    alt: 'The sanctuary stage at The Way: drum kit, microphones and a screen reading “Sinners turned to Salvation”.',
    caption: 'The sanctuary, where we gather each Sunday',
  },
  heart: {
    heading: 'The Heart of Our Community',
    verses: [
      'The Way Praise and Worship is more than just a place to gather on Sundays. It is a vibrant community dedicated to the pursuit of authentic faith and purposeful living.',
      'We believe that every story matters and everyone has a unique path to follow.',
    ],
    quote: 'Your best life begins with your current life. We are here to walk that path with you, one step at a time.',
    link: { label: 'Read our full story', to: '/about' },
  },
  gather: {
    heading: 'Attend in-person or join us online',
    intro: 'We gather every Sunday at 9am — all are welcome.',
    inPerson: { title: 'In-Person', text: 'Join us on Sundays at 9am' },
    online: { title: 'Church Online', text: 'Watch and chat with our online community Sundays at 9am' },
    calendarLabel: 'Add Sunday worship to your calendar',
    /** Text link to the Plan Your Visit chapter. */
    visitLink: { label: 'Planning your first visit?', to: '/visit' },
  },
} as const

export const joinUs = {
  heading: 'Join Us This Sunday',
  text: 'We would love to have you join our community. Whether in-person or online, your presence is welcome here.',
  cta: 'Get Directions',
  /** Secondary text link under the button, to the Plan Your Visit chapter. */
  visitLink: { label: 'Plan your first visit', to: '/visit' },
} as const
