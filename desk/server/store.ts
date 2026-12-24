/** Where the words are kept: GitHub (github.ts), or this working copy while trying things out (dev.ts). */

/** Path → its git blob id, and its text if it is a text. */
export type Files = Map<string, { id: string; text?: string }>
export interface State { head: string; files: Files }

/** New contents, an earlier version by its id, or null to remove the file. */
export interface Write { path: string; put: string | Uint8Array | { id: string } | null }

export interface Entry { id: string; parent: string; when: string; who: string; email: string; message: string }

export interface Store {
  /** All editable files at a commit; without one, as they are now. */
  read(commit?: string): Promise<State>
  /** One commit on top of `parent`. null = something else was published in between. */
  commit(parent: string, writes: Write[], message: string, author: string): Promise<string | null>
  /** Commits that touched the words, newest first. */
  log(): Promise<Entry[]>
  picture(id: string): Promise<Uint8Array>
  /** Is `commit` part of what `later` shows? */
  contains(later: string, commit: string): Promise<boolean>
}

/** Commits by the Desk have this address and no real one: the repository is public. ".invalid" can
 *  never belong to anybody, so GitHub cannot show a stranger's account beside them either. */
export const DESK_EMAIL = 'the-desk@the-way.invalid'
