// Types for dist-html.mjs (imported by tests/checkDist.test.ts).
/** One element of a page. */
export interface PageElement { name: string; attrs: Record<string, string>; text: string; inPost: boolean }
export function elements(html: string): PageElement[]
export function inlineScripts(page: PageElement[]): string[]
export function cspHash(body: string): string
export function cspFromVercel(vercel: { headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }> }): string | null
export function cspDirective(csp: string, name: string): string[] | null
export function inlineHandlers(page: PageElement[]): Array<{ attr: string; tag: string }>
export function countNaN(page: PageElement[], typed?: boolean): number
export function incompleteImages(page: PageElement[]): Array<{ src: string; missing: string[] }>
export function foreignLoads(page: PageElement[]): string[]
export function otherStorage(js: string): string[]
export function pageAssets(page: PageElement[]): { js: string[]; css: string[] }
export function localFiles(text: string): string[]
export function pageFiles(page: PageElement[]): string[]
export function chapterPaths(source: string): string[]
export function ownAddress(page: PageElement[]): string | undefined
export function sitemap(addresses: string[]): string
export function sitemapAddresses(xml: string): string[]
export function routeFile(route: string): string
export function feedPosts(xml: string): string[]
export function openTokens(html: string): string[]
export function openQuestions(list: Array<{ at: string[]; question: string }>): string[]
