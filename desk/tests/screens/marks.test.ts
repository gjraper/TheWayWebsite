import { describe, expect, it } from 'vitest'
import { TOOLS, nextLine, type Edit } from '../../src/lib/marks'

const does = (text: string, e: Edit | undefined) => e && { text: text.slice(0, e.from) + e.text + text.slice(e.to), chosen: (text.slice(0, e.from) + e.text + text.slice(e.to)).slice(...e.select) }
/** Press a button with the words between | and | chosen. */
const press = (name: keyof typeof TOOLS, s: string) => { const [a, b = '', c = ''] = s.split('|') as [string, string?, string?], t = a + b + c; return does(t, TOOLS[name](t, a.length, a.length + b.length))! }

describe('the buttons above the writing area', () => {
  it('bold and italic, on and off again', () => {
    expect(press('Bold', 'a |word| b')).toEqual({ text: 'a **word** b', chosen: 'word' })
    expect(press('Bold', 'a **|word|** b')).toEqual({ text: 'a word b', chosen: 'word' })
    expect(press('Italic', 'a **|word|** b').text).toBe('a ***word*** b')
    expect(press('Italic', 'a *|word|* b').text).toBe('a word b')
  })
  it('keeps spaces outside, and marks each paragraph by itself', () => {
    expect(press('Bold', 'a| word |b').text).toBe('a **word** b')
    expect(press('Bold', '|one\n\ntwo|').text).toBe('**one**\n\n**two**')
  })
  it('writes an example when nothing is chosen', () => expect(press('Bold', 'a ||')).toEqual({ text: 'a **bold words**', chosen: 'bold words' }))
  it('headings, lists and quotes stand apart from the text around them', () => {
    expect(press('Heading', 'one\n|two|\nthree').text).toBe('one\n\n## two\n\nthree')
    expect(press('List', '|a\nb|').text).toBe('- a\n- b')
    expect(press('List', '|- a\n- b|').text).toBe('a\nb')
    expect(press('Quote', '|- a|').text).toBe('> a')
    expect(press('Heading', '||')).toEqual({ text: '## Heading', chosen: 'Heading' })
  })
  it('Enter goes on with a list, and ends it on an empty line', () => {
    expect(does('- a', nextLine('- a', 3))!.text).toBe('- a\n- ')
    expect(does('2. a', nextLine('2. a', 4))!.text).toBe('2. a\n3. ')
    expect(does('- a\n- ', nextLine('- a\n- ', 6))!.text).toBe('- a\n\n')
    expect(nextLine('plain', 5)).toBeUndefined()
  })
})
