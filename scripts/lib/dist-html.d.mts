// Types for dist-html.mjs (imported by tests/checkDist.test.ts).
export function attr(attrs: string, name: string): string | null
export function inlineScripts(html: string): string[]
export function cspHash(body: string): string
export function cspFromVercel(vercel: { headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }> }): string | null
export function cspDirective(csp: string, name: string): string[] | null
export function inlineHandlers(html: string): Array<{ attr: string; tag: string }>
export function countNaN(html: string): number
