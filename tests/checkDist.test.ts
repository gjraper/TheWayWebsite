import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { countNaN, cspDirective, cspFromVercel, cspHash, inlineHandlers, inlineScripts } from '../scripts/lib/dist-html.mjs'

describe('dist HTML checks (scripts/check-dist.mjs)', () => {
  const html = [
    '<head><script>!function(){a()}()</script>',
    '<script type="module" async crossorigin src="/assets/app.js"></script>',
    '<script type="application/ld+json" data-hid="x">{"@type":"Event"}</script>',
    '<script type="module">import("/x.js")</script></head>',
  ].join('')

  it('extracts only inline, executable scripts, byte for byte', () => {
    expect(inlineScripts(html)).toEqual(['!function(){a()}()', 'import("/x.js")'])
  })

  it('hashes like the browser does (sha256, base64, quoted)', () => {
    const expected = createHash('sha256').update('!function(){a()}()').digest('base64')
    expect(cspHash('!function(){a()}()')).toBe(`'sha256-${expected}'`)
  })

  it('reads the CSP from the catch-all vercel.json rule and splits directives', () => {
    const csp = cspFromVercel({
      headers: [
        { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'x' }] },
        { source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'sha256-abc='" }] },
      ],
    })
    expect(csp).not.toBeNull()
    expect(cspDirective(csp!, 'script-src')).toEqual(["'self'", "'sha256-abc='"])
    expect(cspDirective(csp!, 'frame-src')).toBeNull()
  })

  it('finds inline event handlers in tags but not in script text or prose', () => {
    const page = '<link rel="preload" href="/a.css" as="style" onload="this.rel=\'stylesheet\'">' +
      '<p>Come on=time</p><script>x.onclick=1</script><img src="a.png" alt="" ONERROR="x()">'
    expect(inlineHandlers(page).map(h => h.attr.toLowerCase())).toEqual(['onload', 'onerror'])
  })

  it('finds NaN on its own and glued to a CSS unit', () => {
    expect(countNaN('<p>Sunday NaN</p>')).toBe(1)
    expect(countNaN('<style>a{width:NaNpx;margin:NaNrem;transition:NaNms;top:-NaN%}</style>')).toBe(4)
    expect(countNaN('<p>banana Nancy</p>')).toBe(0)
  })
})
