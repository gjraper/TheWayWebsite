/** What a screen reader says of an element: its label, or else its text without the parts that are kept from it. */
export function heard(e: Element): string {
  const copy = e.cloneNode(true) as Element
  copy.querySelectorAll('[aria-hidden="true"]').forEach(x => x.remove())
  return (e.getAttribute('aria-label') ?? copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}
