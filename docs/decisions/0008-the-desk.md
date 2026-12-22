# ADR 0008: The Desk — a companion app where staff edit the site

**Status:** accepted for building, 2026-12-21. Not deployed: Greg has to create the accounts and keys (docs/DESK.md).

## Need

Approved people sign in (OAuth) and change the site's words, write blog posts and keep the
calendar, without touching code and without being able to break the site.

## Decision

- **No database.** The words are files in this repository (`src/content/data/*.json`,
  `src/content/blog/<slug>.json`). Publishing in the Desk makes one git commit through GitHub's API;
  Vercel then rebuilds the site. Visitors still get plain pre-rendered pages, every change has a
  history, and any change can be undone.
- **A separate app** in `desk/`, deployed as its own Vercel project on its own address. The public
  site keeps no secrets and no sign-in; a fault in one origin does not reach the other.
- **Sign in with Google** (OpenID Connect, code flow with PKCE), then an allow-list of addresses
  in the Desk's settings. Google proves who it is; the list decides who may edit.
- **One rulebook**, `src/content/schema.ts`: fields, limits and checks, used by the forms, the
  server and the site's tests.

Not chosen: Decap/Sveltia (each editor needs a GitHub account), Sanity/Contentful/Tina (another
company holds the church's words, and a bill can follow), a database with live reads (slower pages,
a server to keep running).

## Security rules (tests hold them)

1. The browser never says *where* to write. It sends a document id or a slug; the server turns that
   into a path from the rulebook. Only `src/content/data/*.json`, `src/content/blog/*.json` and
   `public/images/blog/*` can ever be written. Never force-push.
2. The server checks every value with `schema.ts` before it writes, whatever the form did.
3. Session: a signed, `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` cookie for 12 hours. The
   allow-list is read again on **every** request. It is a setting at Vercel, and those only change
   with a redeploy: taking someone off works from the moment that is done. Older deployments keep the
   list of their day, so the server answers only at `DESK_URL`. A new `SESSION_SECRET` signs everybody out.
4. Google's ID token: signature, issuer, audience, expiry, nonce and `email_verified` are checked.
   `state` and the PKCE verifier are in a short-lived cookie. Return addresses are local paths only.
   Only two kinds of address are accepted: `@gmail.com` or `@googlemail.com`, or one whose domain is
   the token's `hd` claim (Google Workspace). For any other, `email_verified` only says that somebody
   could read that mailbox once: whoever made a Google account with `office@…` would keep getting in
   after losing the mailbox. The list holds personal addresses, never a shared one.
5. Every request that changes something needs JSON and our own `Origin`.
6. The repository is **public**. So: no e-mail address in a commit (the name only), and nothing
   unpublished is committed: a post cannot be published before its day (in Austin). Commits carry
   `the-desk@the-way.invalid`, an address that can belong to nobody. Drafts stay in the editor's browser until Publish.
7. Pictures: re-encoded in the browser (this removes the location a phone puts in a photo); the
   server accepts WebP or JPEG only, by content and not by name, up to 1.5 MB, and refuses files
   that still carry EXIF/XMP data. Alt text is required.
8. Blog text is Markdown with HTML switched off; links are https, mailto or a path on this site.
9. Missing or short secrets: the server refuses to start, it does not fall back.
10. The sign-in for trying it on your own computer exists only in the Vite dev plugin and is not
    part of what is deployed. A test checks the deployed bundle for it.

## The Desk's API

All JSON. Errors: `{ "error": "<sentence for the editor>" }` and a fitting status.

| Call | Answer |
|---|---|
| `GET /api/session` | `{ user: { name, email } \| null, siteUrl, local }` |
| `GET /api/login?to=/path` · `GET /api/callback` · `POST /api/logout` | sign in and out |
| `GET /api/content` | `{ head, docs: { [id]: { base, value } }, posts: [{ slug, base, value }], toConfirm: { base, value } }`, `base` = git blob id |
| `POST /api/publish` `{ changes: [{ kind: 'doc', id, base, value } \| { kind: 'post', slug, base, value }], images: [{ name, data }], confirmed: string[][] }` | `{ commit }`; 409 `{ error, conflicts }` if someone changed the same thing first; 422 `{ error, problems }`. A new post has `base: null`; `value: null` takes a post down. `images[].data` is base64, `name` is the file name under `/images/blog/` |
| `GET /api/history` | `[{ id, when, who, what: string[], canUndo }]`, newest first, the Desk's own commits only. Each has `details: string[]` as well: what changed, in a few words each ("Prayer Night: starts"), at most 13 lines; empty for a new post, a post taken down and older commits |
| `POST /api/undo` `{ id }` | `{ commit }`. Later changes to other words stay as they are: the undo is joined with them. 409 if a later change touched the same words, or if it is undone already |
| `GET /api/live?commit=…` | `{ live }`: whether the public site already shows that commit (it reads `version.json`, written by the site's build) |
| `GET /images/blog/<name>` | a photograph from the repository, for signed-in editors: the screens can show it before the website has it, and the Content-Security-Policy stays closed |

The server writes `details` itself, from the version on the website and the new one (`summary()` in
`desk/src/lib/change.ts`), and keeps them in the commit message as `Desk-Detail:` lines. Titles are
staff's own text, so every line goes through `plain()` in `desk/server/message.ts`: one line, a limited
length, and none of the signs that make a mention, a reference or another trailer.

Limits (`desk/server/types.ts`): 4.2 MB a request (Vercel stops at 4.5), 20 changes, 4 photographs, 30
publishes or undos a person in ten minutes. An expired GitHub token answers 503 and says whom to tell.

## Consequences

- A change is live after a build, about one or two minutes, not at once.
- The Desk writes to the branch in `CONTENT_BRANCH`. For staff to publish by themselves this is
  `main`; merge `main` back into `develop` before each new piece of work.
- The build is the last gate: if it fails, the old site stays up.
- Sundays only: the day is fixed in code, because many sentences say "Sunday".
