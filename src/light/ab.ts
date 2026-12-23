/**
 * Only for choosing, never on the public site: a small switch between the three backdrops. Also with the keys A, B
 * and C, or with ?backdrop=a, b or c in the address. It remembers the choice from page to page.
 */
export function createSwitch(choose: (which: number) => void): void {
  const NAMES = ['Today’s hills', 'North Austin', 'With the UT Tower']
  const asked = 'abc'.indexOf(new URLSearchParams(location.search).get('backdrop')?.toLowerCase() ?? '-')
  let kept = 1
  try { kept = Number(localStorage.getItem('backdrop') ?? 1) } catch { /* a browser that keeps nothing */ }
  const bar = document.createElement('div')
  bar.style.cssText = 'position:fixed;left:50%;bottom:.5rem;z-index:70;display:flex;gap:.15rem;align-items:center;padding:.2rem .9rem .2rem .25rem;border-radius:99px;transform:translateX(-50%);background:#000a;color:#fff;font:600 .8rem/1.2 system-ui,sans-serif;white-space:nowrap'
  const name = document.createElement('span')
  name.style.cssText = 'min-inline-size:7.6rem;margin-inline-start:.5rem'
  const buttons = NAMES.map((text, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = 'ABC'[i]!
    b.title = text
    b.onclick = () => set(i)
    b.style.cssText = 'inline-size:2.1rem;block-size:2.1rem;border:0;border-radius:99px;background:none;color:inherit;font:inherit;cursor:pointer'
    bar.append(b)
    return b
  })
  bar.append(name)
  function set(to: number) {
    try { localStorage.setItem('backdrop', String(to)) } catch { /* then until the page is loaded again */ }
    // An address that names a backdrop names the one that is shown.
    const here = new URL(location.href)
    if (here.searchParams.has('backdrop')) { here.searchParams.set('backdrop', 'abc'[to]!); history.replaceState(history.state, '', here) }
    name.textContent = NAMES[to]!
    buttons.forEach((b, i) => { b.style.background = i === to ? '#fff' : 'none'; b.style.color = i === to ? '#0b1a30' : '#fff'; b.setAttribute('aria-pressed', String(i === to)) })
    choose(to)
  }
  document.body.append(bar)
  addEventListener('keydown', (e) => { const i = 'abc'.indexOf(e.key.toLowerCase()); if (i >= 0 && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) set(i) })
  set(asked >= 0 ? asked : Math.min(2, Math.max(0, kept || 0)))
}
