# The Desk: changing the website without touching code

The Desk is a small website of its own, only for the people you choose. They sign in with their
Google account and can change the words on the church website, keep the calendar and write for the
blog. When they press **Publish**, the website renews itself; that takes about two minutes.

It is built, and it works on this computer. It is **not online yet**: that needs three things only
you can make (a Google sign-in, a GitHub key and a second Vercel project). The steps are in
[Setting it up for real](#setting-it-up-for-real).

The decisions and security rules behind it are in [ADR 0008](decisions/0008-the-desk.md).

## Trying it on this computer

Open the Terminal in the folder of this project (the one that holds `package.json`). The first time only,
type this and wait until it is done:

```
npm install --prefix desk
```

Then, whenever you like:

```
npm run desk
```

Leave that window open: closing it, or pressing Ctrl and C in it, stops the Desk. Open
<http://localhost:5299> and press **Try it on this computer**. No account is needed: you are "Test Editor".
Two things to know:

- **It changes the real files of the website in this folder.** The button says *Save to this
  computer* instead of *Publish*. Nothing goes online and nothing is committed, but the words in
  `src/content` do change. Use **Undo** under "Lately" on the first screen to take it back. The list
  under "Lately" is forgotten when you stop the Desk, so undo before you stop.
- To see your change on the website, open a second Terminal window in the same folder, type
  `npm run dev -- --port 5199`, and open <http://localhost:5199>.

To play without touching the real words, let it work on a copy of this folder:
`DESK_CONTENT_DIR=/path/to/a/copy npm run desk`.

## What people can change, and what they cannot

| They can | They cannot |
|---|---|
| The words on every page, within a sensible length | The design, the photographs on the pages, the menu order |
| The service time, address, map and Facebook links; these change on every page and in the calendar at once (what describes the place, such as the way by bus, is rewritten by hand) | The day: Sunday is part of too many sentences |
| Events: once, weekly or monthly; cancel one date or a whole event; "not confirmed yet" | Add or remove a page |
| Recent messages, sister churches, questions and answers | Anything else in the code |
| Blog posts with one photograph each; change them or take them down | Use HTML, or place pictures inside the text |
| Answer the questions still open about the website ("Yes, this is right") | |
| Undo what was published | |

Good to know for everyone who uses it:

- **Nothing is on the website until Publish.** Work that is not published yet is kept in that
  browser, on that device. It is not on your phone if you wrote it on the computer. Several changes
  can wait together; untick "Publish this now" to hold one back.
- **Cancelling shows on the website.** On the Calendar screen, press "Cancel" beside the date. After you
  publish, that date stays on the website's calendar, crossed out, with the word "Cancelled", so nobody
  comes to a locked church. This is so for one date of an event that repeats, for a Sunday, and for an
  event with a single date. "Put it back" undoes it.
  When it is a Sunday, the website also says so wherever it names the next service, and names the next one that takes place.
  *Removing* an event is something else ("Take it off the calendar altogether", at the end of the event's own
  screen): then it is gone from the calendar without a word. Remove only what was a mistake; cancel what
  people may be planning to come to.
- **The end moves along with the start,** for the service and for events, so that it takes as long as before.
  The Desk says so below the times; change the end if it is not right.
- **A service time changes everywhere at once,** except in words that name a time themselves, such as
  "about an hour and a half". The Desk lists those before you publish.
- **An event you began and did not add** is not lost: it stands on "Your changes" and on the calendar. If it has
  everything it needs, "Your changes" adds it by itself and says so.
- **Questions that are still open:** when you change words that have one, "Your changes" asks whether that
  answers it. Tick the box only if you know it is right; for an event this also takes "To be confirmed" away.
- **Words that fill themselves in.** In many texts you can write one of these, with the curly brackets,
  and the website puts in the right words. They change by themselves with the service time or the address:

  | You write | Visitors read, at the moment |
  |---|---|
  | `{time}` | 9am |
  | `{times}` | Sundays at 9am |
  | `{early}` | 8:45am, always a quarter of an hour before the service starts |
  | `{end}` | 10:30am |
  | `{address}` | the full address of the church |

- **A blog post cannot be published before its day.** Write it early, keep it in the Desk, and publish
  it when the day has come.
- **Photographs** are made smaller by themselves, and the place that a phone hides in a photo is
  removed. At most four photographs at a time, and about two if they are large. If it is too much, the
  Desk says so; publish them in two goes.
- **Links in a post** are made with the Link button. A web address that is only typed stays plain text.
- **Two people at once** is fine. If both changed the same words, the second person sees both versions
  and chooses. Everything else is joined. A Desk left open reads the website again when you come back to it
  after five minutes; what you are writing stays.
- **The sign-in lasts 12 hours.** If it runs out while you are writing, you sign in again and your
  work is still there.

## Undo

The first screen lists what was published lately: who, when, which page and what changed on it, such as
"Prayer Night: starts". **Undo** puts back **everything** from that one publish, not only a part of it. It
goes to the website at once, and is itself in the list, so an undo can be undone. What
other people published since then stays. If someone changed the **same words** again later, the Desk says
so and changes nothing; then change the words by hand. For anything older, ask Claude: every version is kept.

## Everything published is public, for good

The website's files are in a **public** place on GitHub. Anyone can read them, including every earlier
version. So:

- Undo and "Take this post down" remove something from the **website**, not from that history.
- Never put anything private in the Desk: prayer requests with names, phone numbers, health, an address
  where someone lives. Not even for a minute.
- Ask people before you publish a photograph of them, and parents before you publish one of a child.
- The name of the person who publishes is in the history. Their e-mail address is not.
- What is not published yet stays in the browser and is not public.

If something private was published after all, tell Claude at once. It can be taken out of the history,
but that is special work, and someone may have seen it already.

## Setting it up for real

About an hour, on a computer, and only once. Do the steps in this order; each one needs something from the
one before. You need to be able to sign in to Vercel, Google and GitHub. The names of buttons
there change now and then, so yours may read slightly differently. Never put a key or secret in a chat, an e-mail or a
file of this project: copy it straight from one page into the other.

### 1. Put this version of the website online

The Desk changes files that exist only in the new version of the website, so that version must be online
first. Ask Claude: "publish the new website". Then write down the website's address, starting with
`https://`. You need it in step 5 as `SITE_URL`.

### 2. Make a second project at Vercel

1. On vercel.com: **Add New → Project**, and choose the same repository as the website.
2. Name it, for example, `the-way-desk`. The name becomes the address: `https://the-way-desk.vercel.app`.
3. **Root Directory: `desk`.** This is the important one. Leave "Include files outside the root
   directory in the Build Step" **on**: the Desk shares files with the website.
4. Leave the framework ("Other") and the build commands alone; they come from `desk/vercel.json`.
5. Press **Deploy**. When it is done, open the address. It must say that the Desk is not set up
   completely yet. That is right for now: the settings come in step 5.
6. Write down the exact address, starting with `https://` and without a slash at the end. You need it in
   steps 3 and 5. If you want an address of the church instead, such as
   `desk.` followed by the church's domain, add it now under **Settings → Domains** and use that one everywhere below.

### 3. Make the Google sign-in

1. Go to console.cloud.google.com with the account that should own this, best one of the church.
   Make a new project, for example "The Way Desk".
2. Open **Google Auth Platform** (also called "OAuth consent screen") and fill in a name ("The Desk")
   and a contact address. Audience: **External**.
3. Under **Audience**, press **Publish app**, so that it says "In production". As long as it says
   "Testing", only people on Google's own test list can sign in. The Desk only asks for name and
   e-mail address, so Google should not need to review it. Being "in production" does not let anybody
   into the Desk: that is decided by your own list in step 5.
4. Under **Clients → Create client**, choose **Web application**. Under **Authorized redirect URIs**
   add exactly this, with your own address in front:

   ```
   https://the-way-desk.vercel.app/api/callback
   ```

   It must match to the letter: `https`, no slash at the end. Leave "JavaScript origins" empty.
5. Press **Create**. Google shows the **Client ID** and the **Client secret**. Keep that page open until
   you have copied both in step 5.

### 4. Make the GitHub key

1. On github.com, signed in as the owner of the repository: your picture → **Settings → Developer
   settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name: "The Desk". Expiration: a year, or what GitHub allows. **Put the end date in your calendar.**
3. Repository access: **Only select repositories**, and choose only this website.
4. Permissions → Repository permissions → **Contents: Read and write**. Nothing else. ("Metadata: Read"
   switches itself on.)
5. Press **Generate token** and keep the page open until you have copied it in step 5: it is shown only
   once. It begins with `github_pat_`. The Desk refuses the older kind.

If `main` is protected in the repository's settings, so that every change needs a pull request, the Desk
cannot publish. The owner of this key must be allowed to push to it.

### 5. Fill in the settings

At Vercel, open the **Desk's** project (not the website's): **Settings → Environment Variables**. Add these
nine, one after the other: the name on the left exactly as written here, the value on the right. For each,
choose **Production** only. Mark the three that say "secret" as *Sensitive*.

| Name | What goes in |
|---|---|
| `DESK_URL` | The Desk's address, such as `https://the-way-desk.vercel.app` |
| `SITE_URL` | The website's address, starting with `https://` |
| `GOOGLE_CLIENT_ID` | From step 3 |
| `GOOGLE_CLIENT_SECRET` | From step 3 (secret) |
| `GITHUB_TOKEN` | From step 4 (secret) |
| `GITHUB_REPO` | `gjraper/TheWayWebsite` |
| `CONTENT_BRANCH` | For now `desk-trial`, the branch for trying out in step 6. After that `main` |
| `SESSION_SECRET` | A long random text (secret). Type `openssl rand -base64 48` in the Terminal and copy the whole line it answers |
| `EDITORS` | The address of everyone who may edit, your own too, with commas between them: `one@example.com, two@example.com`. Which addresses work is under [Adding and removing people](#adding-and-removing-people) |

Do not redeploy yet; step 6 begins with that.

**How to redeploy.** Vercel uses changed settings only after a redeploy. This is true every time you change
one, now and later: in the Desk's project, open **Deployments**, press the three dots beside the newest one,
then **Redeploy**, and once more **Redeploy**. Wait until it says **Ready**, about a minute.

### 6. Try it before the staff do

In the first part, nothing you do can reach the real website. It is public on GitHub all the same, so use
harmless words.

1. Ask Claude: "make a branch `desk-trial` from `main` on GitHub". Then redeploy the Desk (see just above).
2. Open the Desk's address and sign in with Google. Change one word and publish it.
3. On github.com, open the repository and choose the branch `desk-trial` instead of `main` (the button above
   the list of files), then **Commits**. The newest one must begin with "Desk:", with your name and without
   your e-mail address.
4. In the Desk, press **Undo** beside that change. On GitHub there must be one more. The Desk keeps
   saying "On its way" in this trial: the real website does not follow this branch.
5. Sign out, and sign in with a Google account that is **not** on the list. It must be refused.

Now for real:

6. At Vercel, change `CONTENT_BRANCH` from `desk-trial` to `main`, and redeploy.
7. Change one word and publish. After about two minutes the Desk must say "It is live". Look at the website,
   then undo it.
8. Do the same once on an iPhone, with a blog post that has a photograph with nobody in it. Take the post
   down afterwards.

## Adding and removing people

Change `EDITORS` in the Desk's settings at Vercel (a comma between addresses), then
[redeploy](#5-fill-in-the-settings).

**Which addresses work.** Two kinds, because only for these can Google say who has the address today:

- a **Gmail** address, which ends in `@gmail.com` (or the older `@googlemail.com`);
- an address of an organization that has its e-mail at Google (**Google Workspace**), under its main name.

Any other address is refused, also when it is in the list and has a Google account. Someone without one of
these can make a Gmail address for free.

**List personal addresses only, one for each person.** Never a shared one such as `office@…` or `info@…`:
everyone who knows its password could change the website, and the history would not say who it was.

**When someone leaves,** take off every address that person used, not only the newest. It works from the
moment the redeploy is finished, not before; then it works at once, even if that person is signed in.

**If a phone or computer is lost** on which somebody was signed in, put a new value in `SESSION_SECRET`
(made as in step 5) and redeploy: that signs everybody out.

## When the GitHub key runs out

The Desk then says "The Desk can no longer reach the website's files". The website itself is not
affected, and nothing anyone wrote is lost. Make a new key as in step 4 (or press "Regenerate" on the
old one), put it in `GITHUB_TOKEN` at Vercel in place of the old one, and
[redeploy](#5-fill-in-the-settings). If you think someone else has seen the key, delete it on GitHub first
and then do the same.

## When something goes wrong

| What you see | What it means and what to do |
|---|---|
| "The Desk is not set up completely yet" | A setting is missing or not good enough. Vercel → the Desk's project → **Logs** names which one |
| Google says "redirect_uri_mismatch" | The address in step 3, point 4, is not exactly `DESK_URL` followed by `/api/callback` |
| "This account cannot edit the website yet" | The address shown is not in `EDITORS`. Perhaps it is another account of the same person |
| "This kind of account cannot be used here" | The address is neither Gmail nor Google Workspace. See [Adding and removing people](#adding-and-removing-people) |
| "Please open the Desk at …" | Someone used an old or other address of the Desk. Use the one it names |
| "The Desk can no longer reach the website's files" | The GitHub key has run out, see above |
| "Something went wrong on our side" | Try again in a minute. If it stays: the Logs at Vercel. After the first setup, most likely the key may not write to the branch |
| "On its way" for longer than ten minutes | The website's own build has failed or waits. The website still shows the version from before, and the published words are safe. Look at the **website's** project at Vercel, or ask Claude |
| The website shows something wrong | Undo it in the Desk. If the Desk itself is down: Vercel → the website's project → an older deployment → **Promote** (or "Instant Rollback") |

A mistake in the Desk cannot take the website down. Every text is checked before it is saved and again
before the website renews itself; if anything does not fit, the old version stays up.

## For whoever works on the code

- `npm run desk:test` checks the types, runs the tests and drives the main path in a real browser. The
  browser part needs Chrome and `playwright-core`; without them it says that it was skipped (see the top
  of `desk/tests/e2e.mjs`).
- `npm run build` in `desk/` makes what goes online; `npm run preview` there shows it with its real
  security headers, but without a working sign-in.
- **The Desk publishes straight to `main`.** Before new work, bring `main` into `develop`, or the
  staff's words are missing there.
- What may be edited, and how long it may be, is in `src/content/schema.ts`. A new field there appears
  in the Desk by itself.
- The writing preview (`.look__text` in `desk/src/desk.css`) copies the text styles of
  `src/pages/BlogPostPage.vue`. Change both.

## Not tried yet

These need the accounts above or devices that were not at hand. Treat step 6 as their first test.

- Signing in with the real Google, and publishing through the real GitHub. Both were only tested against
  stand-ins that answer the way their manuals describe. Try one address of each kind you mean to use
  (Gmail, or an organization's).
- The Desk on Vercel itself: the build there, the addresses, the settings, the Logs. If a publish is on
  GitHub but the website does not start to renew, look in the website's project at Vercel whether it
  refuses changes from an author it does not know. The Desk signs with the made-up address
  `the-desk@the-way.invalid`; it is one line in `desk/server/store.ts`.
- "It is live" after a real publish, and how long it takes.
- Safari, Firefox and real phones. Everything was tried in Chrome, at computer and phone width.
- A screen reader.
