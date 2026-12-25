import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useChapterKeys } from '@/composables/useChapterKeys'

const page = { render: () => h('p', 'words') }
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: page }, { path: '/visit', component: page }, { path: '/about', component: page }] })
const Sheet = defineComponent({
  setup() {
    const main = ref<HTMLElement | null>(null)
    useChapterKeys(main)
    return () => h('main', { ref: main }, [h('p', { id: 'words' }, 'Some words to mark'), h('table', [h('tbody', [h('tr', [h('td', { id: 'day' }, '24')])])]), h('button', { id: 'button' }, 'Press')])
  },
})

let sheet: ReturnType<typeof mount>, went: unknown[]
const at = (id: string) => sheet.element.querySelector(`#${id}`)!
const key = (name: string, target: EventTarget = document.body, more = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...more }))
/** `ms`: how long the finger is on the screen. */
const swipe = (dx: number, { dy = 0, ms = 200, target = at('words') } = {}) => {
  const touch = (type: string, x: number, y: number, time: number) => {
    const e = new Event(type, { bubbles: true }), t = [{ clientX: x, clientY: y }]
    Object.defineProperty(e, 'timeStamp', { value: time })
    target.dispatchEvent(Object.assign(e, { touches: type === 'touchend' ? [] : t, changedTouches: t }))
  }
  touch('touchstart', 200, 200, 1000)
  touch('touchend', 200 + dx, 200 + dy, 1000 + ms)
}
/** The keys wait a moment, to see whether the browser takes them. */
const moment = () => new Promise(r => setTimeout(r, 5))

beforeEach(async () => {
  await router.push('/visit')
  sheet = mount(Sheet, { global: { plugins: [router] }, attachTo: document.body })
  went = []
  vi.spyOn(router, 'push').mockImplementation((to) => { went.push(to); return Promise.resolve() })
})
afterEach(() => { getSelection()?.removeAllRanges(); sheet.unmount(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('from chapter to chapter with ← → and a swipe', () => {
  it('goes to the neighbour in reading order, also after a click into the text', async () => {
    key('ArrowRight'); key('ArrowLeft')
    await moment()
    getSelection()!.collapse(at('words').firstChild, 3)
    key('ArrowRight')
    await moment()
    swipe(-90); swipe(90)
    expect(went).toEqual(['/about', '/', '/about', '/about', '/'])
  })

  it('leaves the arrows to controls, to shortcuts, and to somebody who has marked words', async () => {
    key('ArrowRight', at('button')); key('ArrowRight', document.body, { altKey: true }); key('ArrowRight', document.body, { repeat: true })
    getSelection()!.selectAllChildren(at('words'))
    key('ArrowRight')
    await moment()
    expect(went).toEqual([])
  })

  it('leaves them to somebody who reads with a text cursor: the browser has moved it', async () => {
    getSelection()!.collapse(at('words').firstChild, 3)
    key('ArrowRight')
    getSelection()!.collapse(at('words').firstChild, 4)
    await moment()
    expect(went).toEqual([])
  })

  it('takes an arrow straight after another key for a slip', async () => {
    key('ArrowDown'); key('ArrowRight')
    await moment()
    expect(went).toEqual([])
  })

  it('takes a short, a slanting or a slow stroke, and one over the month, for something else', () => {
    swipe(-40); swipe(-90, { dy: 80 }); swipe(-90, { ms: 1500 }); swipe(-90, { target: at('day') })
    expect(went).toEqual([])
  })

  it('never answers a push to the side in a page that is zoomed or wider than the window', async () => {
    vi.stubGlobal('visualViewport', { scale: 2, width: 390 })
    swipe(-90); key('ArrowRight')
    vi.stubGlobal('visualViewport', { scale: 1, width: 390 })
    vi.spyOn(document.documentElement, 'scrollWidth', 'get').mockReturnValue(448)
    swipe(-90); key('ArrowRight')
    await moment()
    expect(went).toEqual([])
  })
})
