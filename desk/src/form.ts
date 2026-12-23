/** What the fields of one form share: which are wrong, which were left, which still have a question. */
import { computed, inject, nextTick, provide, reactive, ref, type ComputedRef, type Directive, type Ref } from 'vue'
import type { Problem } from '../../src/content/schema'
import { questions, type Asked } from './store'

export interface Form {
  /** The message for a field, once the person has left it (or has asked to see everything). */
  problem: (at: string[]) => string | undefined
  leave: (at: string[]) => void
  showAll: Ref<boolean>
  asked: (at: string[]) => Asked[]
  /** Something to say under a field that is not wrong, and what can be done about it. */
  hint: (at: string[]) => Hint | undefined
  /** The field the page was opened for: “firstSunday.steps.0”. */
  target: string
}
export interface Hint { text: string; button: string; act: () => void }
const key = Symbol('form')
export const fieldId = (at: string[]) => `f-${at.join('-').replace(/[^\w-]/g, '')}`

export function provideForm(docId: string | null, problems: ComputedRef<Problem[]>, target = '', hint: Form['hint'] = () => undefined): Form {
  const left = reactive(new Set<string>()), showAll = ref(false)
  const byField = computed(() => new Map(problems.value.map(p => [p.at.join('.'), p.message])))
  const form: Form = {
    problem: at => { const k = at.join('.'); return showAll.value || left.has(k) ? byField.value.get(k) : undefined },
    leave: at => left.add(at.join('.')),
    showAll,
    asked: at => (docId ? questions.value.filter(q => q.doc.id === docId && q.at?.join('.') === at.join('.')) : []),
    hint,
    target,
  }
  provide(key, form)
  return form
}
export const useForm = () => inject<Form>(key)!

const CONTROL = 'input:not([type=file]), textarea, select, button, a[href], [tabindex]'
/** Bring a field on screen and put the cursor in it. */
export async function goTo(at: string[]) {
  await nextTick()
  // A message can be about a part of a field; then the field it belongs to is the place to go.
  for (let n = at.length; n > 0; n--) {
    const el = document.getElementById(fieldId(at.slice(0, n)))
    if (!el) continue
    // Something tall begins at the top, so that its name is on the screen.
    el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.7 ? 'start' : 'center' })
    ;(el.matches(CONTROL) ? el : el.querySelector<HTMLElement>(CONTROL))?.focus({ preventScroll: true })
    return
  }
}

/** What was pressed is gone: the keyboard and the screen reader go on from the title. */
export async function toTitle() {
  await nextTick()
  document.querySelector<HTMLElement>('h1')?.focus()
}

/** The pressed button was replaced by another: the keyboard goes on from there. */
export async function stay(e: Event, box: string) {
  const el = (e.currentTarget as HTMLElement).closest(box)
  await nextTick()
  el?.querySelector<HTMLElement>('button')?.focus()
}

/** A text area as tall as its text. (`field-sizing` in the CSS does it where the browser can.) */
const size = (el: HTMLTextAreaElement) => {
  if (CSS.supports('field-sizing', 'content')) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + 4}px`
}
export const grow: Directive<HTMLTextAreaElement> = { mounted: size, updated: size }
