# The church's own web address

How to put the website on an address of its own, such as `www.example.org` (used for "the church's
domain" everywhere below). Prices and rules were looked up on 2026-12-22.

**Where things stand (2026-12-23):** the website has a free address, <https://thewaypraise.vercel.app> (Greg's choice). It is a second entry under
**Settings → Domains** of the Vercel project **the-way-website**; the older `the-way-website.vercel.app` keeps working and leads to it (`redirects` in `vercel.json`), and neither the project nor the
GitHub repository had to be renamed. Nothing breaks without a domain of the church's own, but Google finds it harder to trust a free address, and today hardly anybody links to this one yet: the sooner, the easier
([FOUND.md](FOUND.md), step 1). Recommended name: `thewaypraise.org`, free on 2026-12-24.

## In short

- **Buy one `.org` domain in the church's name** (about $12 a year). The website stays where it is, on Vercel, for free.
- **Point the domain at Vercel** with two DNS records. Vercel makes the certificate (the padlock) by itself.
- **Tell the website its address** with one setting, so that search engines and shared links use it.
- The work takes about an hour. The new address usually answers within minutes, at worst a day or two later. The site is never down: the
  `vercel.app` addresses keep working all along, and nothing has to be moved.

## What Greg decides first

1. **The name.** Short, easy to say from the front of the church and to spell over the phone, no hyphens. `.org` is what
   people expect of a church. Look up a few candidates at the shop below; also buy the obvious misspelling if it is cheap.
2. **Who owns it.** The church, not a person: open the account with an e-mail address of the church, turn on two-step sign-in, leave auto-renewal
   on, and give a second person access. A domain that lapses can be lost to somebody else.
3. **Where to buy it.** Recommended: **Porkbun**.

| | A year | Good to know |
|---|---|---|
| **Porkbun** (recommended) | $11.84 (first year on sale at $7.98) | Owner's details stay private. Includes up to 20 forwarding addresses, such as `office@…` to an existing mailbox. Two DNS records to paste |
| Cloudflare | At cost, about the same | Owner's details stay private, free mail forwarding. A more technical place to work in |
| Vercel | Not shown on their pages: check at the till | Nothing to set up at all. But the domain would then live in a personal Vercel account |

**Hosting stays free** as long as it fits Vercel's Hobby plan: "personal or non-commercial use". The site sells nothing, so it does. Their
pages do not say how they see online giving: before adding a "Give" button, ask Vercel's support, or plan for the paid plan.

## The steps

| | Who | What |
|---|---|---|
| 1 | Greg | Done on 2026-12-24: the new design is live on the public site (merged into `main`), so that the new address opens with it |
| 2 | Greg | Buy the domain |
| 3 | Greg, or Claude in the browser with Greg signed in | Vercel → project **the-way-website** → **Settings → Domains → Add Existing**: enter `www.example.org`, and let it add `example.org` too. Make **www the main one**; the bare name redirects to it (Vercel's own advice) |
| 4 | the same | Copy the two records Vercel shows into the domain's DNS page: an **A** record for the bare name (`@`) and a **CNAME** for `www`. Use the values on *that* page, they differ per project. Delete any other A or AAAA record the shop put on `@` or `www` ("parking" records) |
| 5 | nobody | Wait until both show **Valid** in Vercel. The certificate is made within a few minutes after that, and renewed by itself |
| 6 | Claude | Vercel → **Settings → Environment Variables**: `VITE_SITE_URL` = `https://www.example.org`, for Production only: it takes the place of the free address in `src/content/site.ts`. Then publish once more, so that every page carries it |
| 7 | Claude | Check titles, previews and links on the new address. `sitemap.xml`, `robots.txt` and the data for search engines take the new address by themselves |
| 8 | Greg | Put the new address on Facebook, Google Maps (Business Profile), YouTube, e-mail signatures and print. Add the site to Google Search Console and hand in the sitemap |
| 9 | Claude | `npm run tell-search -- https://www.example.org`: Bing and the others learn of the new address at once. Then put it into `scripts/tell-search-engines.mjs` in place of the old one |
| 10 | Claude | Send visitors of both `vercel.app` addresses on to the new one: `redirects` in `vercel.json`, which already does this for the older of the two |

**To see that it worked:** open the bare name and the `www` name, on a phone without Wi-Fi as well. Both must end on `https://www.…` with a padlock. Share a link
in a message to yourself: the photo and the title appear.

**If something goes wrong:** the `vercel.app` addresses still work. Removing the two records or the domain in Vercel undoes everything; no content is touched.

## Later, on the same domain

- **The Desk** (docs/DESK.md) moves to `desk.example.org`: one more CNAME, then `DESK_URL`, `SITE_URL` and the sign-in address registered with Google change with it.
- **E-mail**: free forwarding to an existing mailbox is enough to begin with. Google Workspace is free for nonprofits that Google has verified (in the US a 501(c)(3), alone or under a group exemption).
  Mail records (MX) sit next to the two website records and do not disturb them.

## Notes for whoever does the work

- `VITE_SITE_URL` wins over `site.url` (`src/content/site.ts`), which holds the free address. One of them feeds the canonical link, `og:url` and `og:image`, the link in the calendar files people add to their phones, and the blog (its feed and what search engines read about a post). With neither, those links are left out on purpose. Leave `VITE_SITE_URL` unset for previews: they then name the public address, as they should.
- Set CAA records only if there is a reason; if there are any, allow `letsencrypt.org`, `pki.goog` and `sectigo.com`.
- At Cloudflare the two records must be "DNS only" (grey cloud), or Vercel cannot make the certificate.
- `vercel.json` sends `Strict-Transport-Security … includeSubDomains` for two years: every subdomain that opens in a browser must have a certificate too. The Desk has one; think of it before adding, say, an old mail or camera page on a subdomain.
- Changing the domain or its DNS needs Greg's yes (CLAUDE.md).

Sources: Vercel, [set up a domain](https://vercel.com/docs/domains/set-up-custom-domain), [troubleshooting and record values](https://vercel.com/docs/domains/troubleshooting),
[www or not](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting), [Hobby plan](https://vercel.com/docs/plans/hobby), [terms](https://vercel.com/legal/terms) ·
[Porkbun .org](https://porkbun.com/tld/org) · [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) · [Google for Nonprofits](https://support.google.com/nonprofits/answer/3215869)
