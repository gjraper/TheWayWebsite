import { fullAddress, site } from '../site'

/**
 * Plan Your Visit — chapter II.
 * Facts (day, time, address, links) come from site.ts; only the words live here.
 * Lines marked TODO(content) are pencilled-in placeholders for Greg / the church to confirm.
 */
export const visit = {
  intro:
    'Visiting a church for the first time can feel like a big step. We want you to know what to expect before you arrive, so you can simply come, settle in and worship with us.',

  whenWhere: {
    heading: 'When & Where',
    verses: [
      `We gather ${site.service.timeLabel}, at ${fullAddress}.`,
      `Can’t be there in person? The whole service is streamed on ${site.service.online.platform}.`,
    ],
    /** Uses site.address.mapsUrl. */
    directionsLabel: 'Get Directions',
    /** Uses site.calendarFile. */
    calendarLabel: 'Add Sunday worship to your calendar',
  },

  firstSunday: {
    heading: 'Your First Sunday',
    intro: 'Here is how a typical Sunday morning goes.',
    steps: [
      {
        // TODO(content): confirm the suggested arrival time (8:45am) and what happens on arrival.
        time: '8:45am',
        title: 'Arrive',
        text: 'Come a few minutes early to find a seat, grab a coffee and say hello. Someone will be glad to welcome you.',
      },
      {
        // Start time mirrors site.service (9am, confirmed). TODO(content): confirm the order of service below.
        time: '9am',
        title: 'Worship',
        text: 'We begin together in song and praise. Sing along, or simply listen — whatever feels right to you.',
      },
      {
        // TODO(content): confirm that a message follows worship, and who usually brings it.
        title: 'The Message',
        text: 'Our pastor shares a message from the Bible that speaks to everyday life.',
      },
      {
        // TODO(content): confirm that prayer comes after the message.
        title: 'Prayer',
        text: 'We close in prayer. If you would like someone to pray with you, just ask.',
      },
      {
        // End time mirrors the confirmed 9:00–10:30 service. TODO(content): confirm there is fellowship time at the end.
        time: 'until 10:30am',
        title: 'Fellowship',
        text: 'Stay a while afterwards to meet people and get to know our church family.',
      },
    ],
  },

  wear: {
    heading: 'What to Wear',
    verses: [
      'Come as you are. You will see everything from jeans to Sunday best, and you will be welcome in either.',
    ],
  },

  parking: {
    heading: 'Parking',
    verses: [
      // TODO(content): confirm where visitors park (on-site lot? street parking? any reserved visitor spaces?).
      'There is free parking on site. If it is your first time, let us know and we will help you find your way in.',
    ],
  },

  kids: {
    heading: 'Kids',
    verses: [
      // TODO(content): confirm what is offered for children (kids’ church? nursery? ages? or children stay in the service?).
      'Children are always welcome in the service with their families. Little ones make a joyful noise, and we love to hear it.',
    ],
  },

  accessibility: {
    heading: 'Accessibility',
    verses: [
      // TODO(content): confirm step-free entrance, accessible parking and restrooms before publishing.
      'Our building has a step-free entrance and accessible restrooms. If you need any help getting in or finding a seat, please ask anyone on our welcome team.',
    ],
  },

  online: {
    heading: 'Online Instead?',
    verses: [
      `If you can’t join us in person, you can still worship with us. We stream every service live on ${site.service.online.platform}, ${site.service.timeLabel}.`,
    ],
    link: { label: 'Watch & Listen', to: '/watch' },
  },

  faq: {
    heading: 'Questions You May Have',
    items: [
      {
        // Mirrors the confirmed 9:00–10:30 service (site.service) — update both together.
        q: 'How long is the service?',
        a: 'About an hour and a half, from 9am to 10:30am.',
      },
      {
        // TODO(content): confirm visitors don’t need to register or call ahead.
        q: 'Do I need to sign up or let you know I am coming?',
        a: 'No. Just come. If you would like to say hello beforehand, you can send us a message on Facebook.',
      },
      {
        // TODO(content): confirm the style of music.
        q: 'What is the music like?',
        a: 'Our worship is lively and heartfelt, with a band leading songs that are easy to join in with.',
      },
      {
        // TODO(content): confirm how giving is handled during the service.
        q: 'Will I be expected to give?',
        a: 'Not at all. You are our guest. There is an opportunity to give during the service for those who call The Way their home, but please don’t feel any pressure.',
      },
      {
        // TODO(content): confirm the pastor (or a prayer team) is available to pray with people after the service.
        q: 'Can someone pray with me?',
        a: 'Yes. Our pastor is a firm believer in the power of prayer and would be glad to pray with you. Just ask after the service.',
      },
    ],
  },
} as const
