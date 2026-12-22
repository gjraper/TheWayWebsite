/** What the buttons above the writing area do to the text (Markdown). Each can be pressed again to undo itself. */

/** Replace from…to by `text`, then select. */
export interface Edit { from: number; to: number; text: string; select: [number, number] }
type Tool = (text: string, start: number, end: number) => Edit

/** **bold**, *italic* */
const around = (mark: string, sample: string): Tool => (text, start, end) => {
  // Spaces at the edges stay outside: “** word**” would show the stars.
  while (start < end && /\s/.test(text[start]!)) start++
  while (end > start && /\s/.test(text[end - 1]!)) end--
  const n = mark.length, words = text.slice(start, end)
  const outer = text.slice(start - n, start) === mark && text.slice(end, end + n) === mark && (n > 1 || text[start - 2] !== '*' || text.slice(start - 3, start) === '***')
  if (outer) return { from: start - n, to: end + n, text: words, select: [start - n, end - n] }
  const inside = words || sample
  // A mark cannot reach over an empty line: every paragraph gets its own.
  const made = inside.split(/(\n\s*\n)/).map((p, i) => (i % 2 || !p ? p : `${mark}${p}${mark}`)).join('')
  return { from: start, to: end, text: made, select: made.length === inside.length + 2 * n ? [start + n, start + n + inside.length] : [start, start + made.length] }
}

/** Something at the start of the line(s): “## ”, “- ”, “> ” */
const before = (mark: string, sample: string): Tool => (text, start, end) => {
  const from = text.lastIndexOf('\n', start - 1) + 1
  const stop = text.indexOf('\n', end), to = stop < 0 ? text.length : stop
  const lines = text.slice(from, to).split('\n')
  const on = lines.every(l => !l.trim() || l.startsWith(mark))  && lines.some(l => l.trim())
  let made = lines.map(l => (on ? l.slice(l.startsWith(mark) ? mark.length : 0) : l.trim() ? mark + l.replace(/^(?:#{1,6} |[-*] |> )/, '') : l)).join('\n')
  if (!made.trim() && !on) made = mark + sample
  // These stand on their own: an empty line keeps them apart from the text around them.
  const head = !on && from > 0 && text.slice(from - 2, from) !== '\n\n' ? '\n' : ''
  const tail = !on && to < text.length && text.slice(to, to + 2) !== '\n\n' ? '\n' : ''
  const at = from + head.length
  return { from, to, text: head + made + tail, select: [at + (on || lines.length > 1 ? 0 : mark.length), at + made.length] }
}

export const TOOLS = {
  Heading: before('## ', 'Heading'),
  Bold: around('**', 'bold words'),
  Italic: around('*', 'slanted words'),
  List: before('- ', 'First thing'),
  Quote: before('> ', 'The words of the quote'),
} satisfies Record<string, Tool>

/** Enter in a list begins the next item; Enter on an empty item ends the list. */
export function nextLine(text: string, at: number): Edit | undefined {
  const from = text.lastIndexOf('\n', at - 1) + 1
  const [, mark, rest] = text.slice(from, at).match(/^(- |> |\d+\. )(.*)$/) ?? []
  if (!mark) return
  if (!rest!.trim()) return { from, to: at, text: '\n', select: [from + 1, from + 1] }
  const next = /^\d/.test(mark) ? `${Number.parseInt(mark) + 1}. ` : mark
  return { from: at, to: at, text: `\n${next}`, select: [at + 1 + next.length, at + 1 + next.length] }
}
