/**
 * Every way the site says when the Sunday service is, worked out from its start and end ("09:00",
 * "10:30"). Pure. Relative imports only: vite.config.ts reads this too (through content/site.ts).
 */
const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']
const split = (time: string) => time.split(':').map(Number) as [number, number]
const clock = (minutes: number) => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':')

/** "09:00" → "9am", "10:30" → "10:30am", "12:00" → "12pm". */
export function shortTime(time: string): string {
  const [h, m] = split(time)
  return `${h % 12 || 12}${m ? `:${time.slice(3)}` : ''}${h < 12 ? 'am' : 'pm'}`
}

/** "09:00" → "nine o’clock in the morning", "10:30" → "half past ten in the morning", "12:00" → "noon". */
export function spokenTime(time: string): string {
  const [h, m] = split(time)
  if (h === 12 && !m) return 'noon'
  const hour = HOURS[h % 12]!
  const said = m === 0 ? `${hour} o’clock` : m === 15 ? `a quarter past ${hour}` : m === 30 ? `half past ${hour}`
    : m === 45 ? `a quarter to ${HOURS[(h + 1) % 12]}` : `${h % 12 || 12}:${time.slice(3)}`
  return `${said} in the ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}`
}

export function serviceWords(start: string, end: string) {
  const [h, m] = split(start)
  const [endH, endM] = split(end)
  const short = shortTime(start)
  const when = h < 12 ? 'This morning' : h === 12 && !m ? 'Today' : h < 17 ? 'This afternoon' : 'This evening'
  return {
    /** Short phrase used in running text: "Sundays at 9am". */
    timeLabel: `Sundays at ${short}`,
    /** Just the time, after a date: "9am". */
    timeShort: short,
    /** Written out, on the first screen of Home: "Sundays · nine o’clock in the morning". */
    timeWords: `Sundays · ${spokenTime(start)}`,
    /** "9:00 AM" */
    time: `${h % 12 || 12}:${start.slice(3)} ${h < 12 ? 'AM' : 'PM'}`,
    /** "Sundays · 9am" */
    shortLabel: `Sundays · ${short}`,
    /** "10:30am" */
    endShort: shortTime(end),
    /** A quarter of an hour before, when to arrive: "8:45am". Never the day before. */
    earlyShort: shortTime(clock(Math.max(0, h * 60 + m - 15))),
    /** "This morning at 9am", said on the day itself, before the service. */
    today: `${when} at ${short}`,
    durationMinutes: endH * 60 + endM - h * 60 - m,
  }
}
