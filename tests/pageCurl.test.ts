import { afterEach, describe, expect, it, vi } from 'vitest'
import { cssTimeMs, curlPose, easeTurn, prepareTurn } from '@/composables/pageCurl'

describe('page curl geometry', () => {
  const R = 100
  it('keeps paper left of the fold flat', () => {
    expect(curlPose(200, 500, R)).toEqual({ dx: 0, z: 0, theta: 0 })
  })
  it('bends paper on the cylinder up toward the reader', () => {
    const quarter = curlPose(500 + (Math.PI * R) / 2, 500, R)
    expect(quarter.theta).toBeCloseTo(Math.PI / 2)
    expect(quarter.z).toBeCloseTo(R)
    expect(quarter.dx + 500 + (Math.PI * R) / 2).toBeCloseTo(500 + R) // sits at the top of the curl
  })
  it('lays paper past half a turn face-down, travelling back left', () => {
    const p = curlPose(500 + Math.PI * R + 50, 500, R)
    expect(p.theta).toBe(Math.PI)
    expect(p.z).toBe(2 * R)
    expect(500 + Math.PI * R + 50 + p.dx).toBeCloseTo(450)
  })
  it('is continuous across the cylinder boundaries (no tearing)', () => {
    const fold = 300
    for (const edge of [fold, fold + Math.PI * R]) {
      const a = curlPose(edge - 0.001, fold, R)
      const b = curlPose(edge + 0.001, fold, R)
      expect(Math.abs(a.dx - b.dx)).toBeLessThan(0.01)
      expect(Math.abs(a.z - b.z)).toBeLessThan(0.01)
    }
  })
  it('eases from 0 to 1, moving immediately (no laggy ease-in)', () => {
    expect(easeTurn(0)).toBe(0)
    expect(easeTurn(1)).toBe(1)
    expect(easeTurn(0.1)).toBeGreaterThan(0.15)
    for (let i = 0; i < 20; i++) expect(easeTurn((i + 1) / 20)).toBeGreaterThan(easeTurn(i / 20))
  })
})

describe('cssTimeMs', () => {
  it('reads ms and s (the minifier turns 1300ms into 1.3s)', () => {
    expect(cssTimeMs('1300ms', 0)).toBe(1300)
    expect(cssTimeMs(' 1.3s', 0)).toBe(1300)
    expect(cssTimeMs('nonsense', 900)).toBe(900)
  })
})

describe('turning-page copy (cloneVisible)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('prunes the off-screen rows of a table that runs off the screen, keeping the visible ones', () => {
    const vh = window.innerHeight
    // Rows: one above the screen, two on it, two below it. Each row 100 px tall.
    const tops = [-200, 0, 100, vh + 10, vh + 110]
    document.body.innerHTML = `<div class="sheet"><table class="grid"><tbody>${tops
      .map((t, i) => `<tr data-top="${t}"><td>row ${i}</td><td>x</td></tr>`)
      .join('')}</tbody></table></div>`
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const tr = this.closest('tr')
      if (tr) {
        const top = Number(tr.getAttribute('data-top'))
        return new DOMRect(0, top, 800, 100)
      }
      // .sheet and the table span every row
      return new DOMRect(0, -200, 800, vh + 310)
    })

    const turn = prepareTurn('fade')!
    const copy = document.querySelector('.curl--still .grid') as HTMLTableElement
    expect(copy).not.toBeNull()
    const rows = Array.from(copy.rows)
    // Rows wholly below the screen are dropped.
    expect(rows).toHaveLength(3)
    // The row above keeps its cells (column widths, borders) but not their contents, at its height.
    expect(rows[0]!.cells).toHaveLength(2)
    expect(rows[0]!.textContent).toBe('')
    expect(rows[0]!.style.height).toBe('100px')
    // Visible rows are untouched.
    expect(rows[1]!.textContent).toBe('row 1x')
    expect(rows[2]!.textContent).toBe('row 2x')
    // The real page is never modified.
    expect(document.querySelectorAll('.sheet:not([aria-hidden]) tr')).toHaveLength(5)
    turn.finish()
    expect(document.querySelector('.curl')).toBeNull()
  })
})
