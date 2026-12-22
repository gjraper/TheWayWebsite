import { describe, expect, it } from 'vitest'
import { isPostLink, NEW_TAB, postHtml } from '@/lib/postHtml'

const html = (md: string) => postHtml(md).trim()

describe('a blog post’s text → HTML', () => {
  it('makes paragraphs, bold, italic, lists, quotes and rules', () => {
    expect(html('One **two** *three*\nnew line\n\nFour')).toBe('<p>One <strong>two</strong> <em>three</em><br>\nnew line</p>\n<p>Four</p>')
    expect(html('- a\n- b')).toBe('<ul>\n<li>a</li>\n<li>b</li>\n</ul>')
    expect(html('1. a\n2. b')).toBe('<ol>\n<li>a</li>\n<li>b</li>\n</ol>')
    expect(html('> said')).toBe('<blockquote>\n<p>said</p>\n</blockquote>')
    expect(html('a\n\n---\n\nb')).toBe('<p>a</p>\n<hr>\n<p>b</p>')
  })

  it('has headings of two sizes that start at h2 and never skip a level', () => {
    expect(html('# A\n\n## B\n\n### C\n\n##### D')).toBe('<h2>A</h2>\n<h2>B</h2>\n<h3>C</h3>\n<h3>D</h3>')
    expect(html('### First')).toBe('<h2>First</h2>')
    expect(html('Words\n---')).toBe('<p>Words</p>\n<hr>') // a line under a paragraph is a line, not a heading
  })

  it('prints HTML, pictures, code and quotes as they were typed', () => {
    expect(html('<script>alert(1)</script> <b onclick="x()">b</b>')).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt; &lt;b onclick=&quot;x()&quot;&gt;b&lt;/b&gt;</p>')
    expect(html('![alt](/images/x.jpg)')).not.toContain('<img')
    expect(html('`code` and\n\n    four spaces')).not.toContain('<code')
    expect(html('"Straight" -- isn\'t it... https://example.org')).toBe('<p>&quot;Straight&quot; -- isn\'t it... https://example.org</p>')
  })

  it('opens other websites safely in a new tab and says so; our own pages and mail stay plain', () => {
    expect(html('[x](https://example.org)')).toBe(`<p><a href="https://example.org" target="_blank" rel="noopener noreferrer">x${NEW_TAB}</a></p>`)
    expect(html('[x](/visit)')).toBe('<p><a href="/visit">x</a></p>')
    expect(html('[x](mailto:editor@example.com)')).toBe('<p><a href="mailto:editor@example.com">x</a></p>')
    expect(html('[a](/visit) [**b**](https://example.org)')).toMatch(/<a href="\/visit">a<\/a> <a href="https:\/\/example\.org" target="_blank"[^>]*><strong>b<\/strong><span/)
  })

  it.each([
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java&#115;cript:alert(1)', 'data:text/html,x', 'http://example.org', '//example.org', '/\\example.org', '\\\\example.org', 'vbscript:x', 'ftp://example.org', 'visit', '#x', 'https:example.org',
  ])('makes no link to %s', (url) => {
    expect(isPostLink(url)).toBe(false)
    expect(html(`[x](${url})`)).not.toContain('<a')
    expect(html(`[x](<${url}>)`)).not.toContain('<a')
    expect(html(`<${url}>`)).not.toContain('<a')
  })
  it('knows no links by reference or by guessing', () => {
    expect(html('[x][1]\n\n[1]: https://example.org')).not.toContain('<a')
    expect(html('www.example.org')).not.toContain('<a')
  })
  it('keeps a quotation mark in an address from ending it', () => {
    expect(html('[x](https://example.org/"onmouseover="alert(1))')).not.toMatch(/<a[^>]*\sonmouseover/)
  })
})
