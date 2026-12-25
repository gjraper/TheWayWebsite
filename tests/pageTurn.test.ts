import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createRouter, createWebHistory, type Router } from 'vue-router'
import {
  installPageTurn, onPageLeave, onPageSettled, onPageSwapped, placePage, setPainter, turningTo, type Painter,
} from '@/composables/usePageTurn'
import { setMotion } from '@/composables/motionPref'

enableAutoUnmount(afterEach)

/** A painter driven by hand: strokes finish when the test says so. Same contract as light/wipe.ts. */
function fakePainter(log: string[]) {
  let finish: (() => void) | null = null
  const run = (name: string) => {
    finish?.() // a new stroke settles the one before it
    log.push(name)
    return new Promise<void>((resolve) => { finish = () => { finish = null; resolve() } })
  }
  return {
    painter: {
      cover: forward => run(`cover:${forward ? 'forward' : 'back'}`),
      reveal: () => run('reveal'),
      cancel: () => { log.push('cancel'); finish?.() },
    } satisfies Painter,
    /** The current stroke reaches the far side. */
    async done() { finish?.(); await flushPromises() },
    get busy() { return finish !== null },
  }
}

const log: string[] = []
const off: Array<() => void> = []
let router: Router
let paint: ReturnType<typeof fakePainter>
let shown: () => string

const turning = () => document.documentElement.classList.contains('is-turning')
/** Nothing may be left over once the navigation has ended. */
function expectClear() {
  expect(turning()).toBe(false)
  expect(turningTo.value).toBe('')
  expect(paint.busy).toBe(false)
}
/** Let every stroke run to its end, however many there are. */
async function playOut() {
  await flushPromises()
  for (let i = 0; i < 8 && paint.busy; i++) await paint.done()
}

/** Lets a test decide when (or whether) the lazy page arrives. */
let lazy: { arrive: () => void; fail: () => void }

beforeEach(async () => {
  log.length = 0
  setMotion('full')
  window.history.replaceState(null, '', '/')
  const page = (name: string) => ({ template: `<h1 id="page-title" tabindex="-1">${name}</h1><a id="on" href="/">on</a><p id="part">…</p>` })
  router = createRouter({
    history: createWebHistory(),
    scrollBehavior: placePage,
    routes: [
      { path: '/', component: page('home') },
      { path: '/visit', component: page('visit') },
      { path: '/about', component: page('about') },
      {
        path: '/calendar',
        component: () => new Promise((resolve, reject) => {
          lazy = { arrive: () => resolve(page('calendar')), fail: () => reject(new Error('Failed to fetch dynamically imported module')) }
        }),
      },
      { path: '/watch', component: page('watch') },
    ],
  })
  installPageTurn(router)
  const w = mount({ template: '<RouterView />' }, { global: { plugins: [router] }, attachTo: document.body })
  await router.isReady()
  await flushPromises()
  shown = () => w.find('h1').text()
  paint = fakePainter(log)
  setPainter(paint.painter)
  off.push(
    onPageLeave(() => log.push('leave')),
    onPageSwapped(covered => log.push(`swap:${shown()}${covered ? '' : ':bare'}`)),
    onPageSettled(() => log.push('settled')),
  )
})
afterEach(() => {
  off.splice(0).forEach(stop => stop())
  setPainter(null)
  vi.restoreAllMocks()
})

describe('page turn', () => {
  it('covers, swaps underneath, then lifts', async () => {
    void router.push('/visit')
    await flushPromises()
    expect(log).toEqual(['leave', 'cover:forward'])
    expect(shown()).toBe('home') // still the old page until the screen is covered
    expect(turningTo.value).toBe('/visit')
    expect(turning()).toBe(true)

    await paint.done()
    expect(log).toEqual(['leave', 'cover:forward', 'swap:visit', 'reveal'])
    expect(turningTo.value).toBe('')
    expect(document.activeElement?.id).toBe('page-title')

    await paint.done()
    expect(log.at(-1)).toBe('settled')
    expectClear()
  })

  it('strokes travel backwards when returning', async () => {
    void router.push('/about')
    await playOut()
    void router.push('/visit')
    await flushPromises()
    expect(log).toContain('cover:back')
    await playOut()
    expect(shown()).toBe('visit')
  })

  it('a link to the page you are on goes back to its top, without a turn', async () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    await router.push('/')
    await flushPromises()
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(document.activeElement?.id).toBe('page-title')
    expect(log).toEqual([])
    expectClear()
  })

  it('does not paint for calm motion, or when there is no painter', async () => {
    setMotion('calm')
    await router.push('/visit')
    await flushPromises()
    expect(log).toEqual(['leave', 'swap:visit:bare', 'settled'])
    expectClear()

    setMotion('full')
    setPainter(null)
    log.length = 0
    await router.push('/about')
    await flushPromises()
    expect(log).toEqual(['leave', 'swap:about:bare', 'settled'])
    expectClear()
  })

  it('rapid clicks share one cover and show only the last page', async () => {
    for (const to of ['/visit', '/about', '/watch', '/visit', '/visit', '/about']) { void router.push(to); await Promise.resolve() }
    await playOut()
    expect(shown()).toBe('about')
    expect(log.filter(l => l.startsWith('cover'))).toHaveLength(1)
    expect(log.filter(l => l === 'reveal')).toHaveLength(1)
    expect(log.filter(l => l === 'settled')).toHaveLength(1)
    // The paint may lift only once the right page is in place.
    expect(log.indexOf('reveal')).toBeGreaterThan(log.indexOf('swap:about'))
    expect(log.some(l => l === 'swap:visit' || l === 'swap:watch')).toBe(false)
    expectClear()
  })

  it('a click while the paint is lifting covers again and ends clean', async () => {
    void router.push('/visit')
    await flushPromises()
    await paint.done()
    expect(log.at(-1)).toBe('reveal')
    void router.push('/about')
    await flushPromises()
    expect(log.at(-1)).toBe('cover:forward')
    expect(turning()).toBe(true)
    await playOut()
    expect(shown()).toBe('about')
    expect(log.filter(l => l === 'settled')).toHaveLength(1)
    expectClear()
  })

  it('the back button during a cover goes back, and the screen clears', async () => {
    void router.push('/visit')
    await playOut()
    void router.push('/about')
    await flushPromises()
    expect(turning()).toBe(true)
    router.back()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/'))
    await playOut()
    await vi.waitFor(() => expect(shown()).toBe('home'))
    await playOut()
    expectClear()
  })

  it('a system back gesture that animates itself wipes away a half-painted screen at once', async () => {
    void router.push('/visit')
    await playOut()
    void router.push('/about')
    await flushPromises()
    log.length = 0
    const event = new PopStateEvent('popstate', { state: { position: 0 } })
    Object.defineProperty(event, 'hasUAVisualTransition', { value: true })
    window.history.replaceState({ position: 0 }, '', '/')
    window.dispatchEvent(event)
    await flushPromises()
    expect(log[0]).toBe('leave')
    expect(log).toContain('cancel')
    expect(log).not.toContain('reveal')
    expect(shown()).toBe('home')
    expectClear()
  })

  it('clicking the current page during a cover cancels the turn and brings the page back to life', async () => {
    void router.push('/visit')
    await flushPromises()
    void router.push('/')
    await playOut()
    expect(shown()).toBe('home')
    expect(log).toEqual(['leave', 'cover:forward', 'swap:home', 'reveal', 'settled'])
    expectClear()
  })

  it('a guard that says no leaves the reader on the same, live page', async () => {
    const stop = router.beforeResolve(to => to.path !== '/visit')
    await Promise.all([router.push('/visit'), playOut()])
    await playOut()
    stop()
    expect(shown()).toBe('home')
    expect(log.slice(-3)).toEqual(['swap:home', 'reveal', 'settled'])
    expectClear()
  })

  it('switching to calm motion mid-cover does not leave paint behind', async () => {
    void router.push('/visit')
    await flushPromises()
    setMotion('calm')
    void router.push('/about')
    await playOut()
    expect(shown()).toBe('about')
    expect(log).toContain('cancel')
    expectClear()
  })

  it('survives a painter that breaks', async () => {
    setPainter({ cover: () => Promise.reject(new Error('gl')), reveal: () => Promise.reject(new Error('gl')), cancel() {} })
    await router.push('/visit')
    await flushPromises()
    expect(shown()).toBe('visit')
    expectClear()
  })

  it('survives a hook that throws', async () => {
    off.push(onPageLeave(() => { throw new Error('x') }), onPageSwapped(() => { throw new Error('x') }), onPageSettled(() => { throw new Error('x') }))
    void router.push('/visit')
    await playOut()
    expect(shown()).toBe('visit')
    expectClear()
  })

  it('#anchors on the same page never paint', async () => {
    await router.push('/#part')
    await flushPromises()
    expect(log).toEqual([])
    expectClear()
  })

  it('scrolls to the top on a new page, but leaves a real #anchor to the router', async () => {
    setMotion('calm')
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const top = expect.objectContaining({ top: 0, behavior: 'instant' })
    await router.push('/visit')
    await flushPromises()
    expect(scroll.mock.calls).toEqual([[top]])
    await router.push('/about#part')
    await flushPromises()
    expect(scroll).toHaveBeenCalledTimes(2)
    expect(scroll).toHaveBeenLastCalledWith(expect.not.objectContaining({ behavior: 'instant' })) // the router, to the part
    await router.push('/visit#nowhere')
    await flushPromises()
    expect(scroll).toHaveBeenCalledTimes(3)
    expect(scroll).toHaveBeenLastCalledWith(top)
  })

  describe.each(['full', 'calm'] as const)('Back and Forward, %s motion', (motion) => {
    const places: number[] = []
    beforeEach(() => {
      setMotion(motion)
      window.scrollTo(0, 0)
      places.length = 0
      // By the time the light looks at the new page, it is in its place.
      off.push(onPageSwapped(() => places.push(window.scrollY)))
    })
    const go = async (to: string) => { void router.push(to); await playOut() }
    const travel = async (delta: number, page: string) => {
      router.go(delta)
      await vi.waitFor(async () => { await playOut(); expect(shown()).toBe(page) })
      await playOut()
    }

    it('return to where the reader was; a new visit starts at the top', async () => {
      window.scrollTo(0, 700)
      await go('/visit')
      window.scrollTo(0, 1500)
      await go('/about')
      window.scrollTo(0, 300)
      await travel(-1, 'visit')
      expect(window.scrollY).toBe(1500)
      await travel(-1, 'home')
      expect(window.scrollY).toBe(700)
      await travel(2, 'about')
      expect(window.scrollY).toBe(300)
      await go('/visit')
      expect(window.scrollY).toBe(0)
      expect(places).toEqual([0, 0, 1500, 700, 300, 0])
      expectClear()
    })

    it('take the focus to the link the reader left by, also within one page', async () => {
      const at = (path: string, id: string) => vi.waitFor(async () => {
        await playOut()
        expect(router.currentRoute.value.fullPath).toBe(path)
        expect(document.activeElement?.id).toBe(id)
      })
      const press = () => document.getElementById('on')!.focus()
      press(); await go('/#part'); await at('/#part', 'part')
      press(); await go('/visit'); await at('/visit', 'page-title')
      router.go(-1); await at('/#part', 'on')
      document.getElementById('part')!.focus()
      router.go(-1); await at('/', 'on')
      router.go(1); await at('/#part', 'part')
    })

    it('the same page twice has two places', async () => {
      window.scrollTo(0, 200)
      await go('/visit')
      await go('/')
      window.scrollTo(0, 900)
      await go('/about')
      await travel(-1, 'home')
      expect(window.scrollY).toBe(900)
      await travel(-2, 'home')
      expect(window.scrollY).toBe(200)
    })
  })

  describe('a page that has to be fetched', () => {
    beforeEach(() => { vi.spyOn(window.location, 'assign').mockImplementation(() => {}) })

    it('paints only once it has arrived', async () => {
      void router.push('/calendar')
      await flushPromises()
      expect(log).toEqual([])
      lazy.arrive()
      await playOut()
      expect(shown()).toBe('calendar')
      expectClear()
    })

    it('is loaded the ordinary way when the fetch fails', async () => {
      const nav = router.push('/calendar').catch(() => 'failed')
      await flushPromises()
      lazy.fail()
      expect(await nav).toBe('failed')
      expect(window.location.assign).toHaveBeenCalledWith('/calendar')
      expect(shown()).toBe('home')
      expectClear()
    })

    it('failing late does not pull the reader away from the page they chose next', async () => {
      const nav = router.push('/calendar').catch(() => 'failed')
      await flushPromises()
      void router.push('/visit')
      await flushPromises()
      lazy.fail()
      await nav
      await playOut()
      expect(shown()).toBe('visit')
      expect(window.location.assign).not.toHaveBeenCalled()
      expectClear()
    })

    it('chosen during another cover: the paint lifts, then the turn happens when it arrives', async () => {
      void router.push('/visit')
      await flushPromises()
      void router.push('/calendar')
      await playOut()
      expect(shown()).toBe('home')
      expectClear()
      lazy.arrive()
      await playOut()
      expect(shown()).toBe('calendar')
      expectClear()
    })
  })
})
