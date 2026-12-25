# Being found: Google, Maps and the others

How people who search find The Way, what the website does for that by itself, and what only the church can do.
Rules, button words, prices and addresses were looked up on 2026-12-24.

## In short

- **The website has done its part.** Every page tells search engines who we are, where, and when we worship, and a list of all pages is ready for them.
- **Three steps only the church can take bring the most:** an address of its own (about $12 a year, Greg decides), **Google Search Console** (free; it tells Google that the
  site exists) and a **Google Business Profile** (free; it puts the church on the map, and what people see for "church near me" comes from there, not from websites).
- **A new address takes time.** Google needs days to weeks to read a new site. After that the church's name together with "Austin", and "church Georgian Drive", are realistic within weeks.
  For "the way praise" alone (three everyday words, and the name of songs and sermons) and for a place among the first for "nondenominational church north Austin", think in months, and only with
  the Business Profile. "Church in Austin" will not come: hundreds of churches want that place.
- **Nobody can promise the first place**, and Google does not sell it. Whoever offers it for money is not telling the truth.

## What the church settles first

| | Question | Why |
|---|---|---|
| 1 | Who owns the building, and may the church use this address and list itself here? | Google can ask for it. Good to have on paper: "The Way Praise and Worship meets at 11010 Georgian Dr, Austin, TX 78753, every Sunday from 9:00 to 10:30am. The church may use this address and list itself here." |
| 2 | Is there a permanent sign with the church's full name, and what does it say, word for word? | Google wants to see one, and the name in the profile must be the name on the sign. Letters on the door or a window are enough. A sign outside may need a [permit from the city](https://www.austintexas.gov/page/sign-permits) |
| 3 | Which building is it on the map? Answered by Greg (2026-12-22): the southern of the two, [30.37691, -97.68299](https://www.google.com/maps?q=30.37691,-97.68299), right below the place where Google puts the address. The City has 11010 there too | The pin is set by hand, because Google's own for the address stands on the northern building (30.37715, -97.68293), where the sister churches meet. The address is always **11010** Georgian Dr. Some public records write 11012: check which number stands on the papers you show |
| 4 | Do people really say "The Way Praise" or "The Way Praise ATX"? | The site names both to Google as other names of the church (`otherNames` in `src/content/site.ts`). If nobody does, they go |
| 5 | A phone number or an e-mail address that the church really answers | Google accepts the website instead, Apple asks for a number, and some people want to call. The site would show it too |
| 6 | Which Google account belongs to the church, and who is the second person with access? | So that nothing hangs on one person |
| 7 | In which month and year did the church begin? | The profile asks for it |
| 8 | Has somebody tried the way in with a wheelchair, from the parking lot and from the bus stop? | Until then neither the site nor the profile says anything about it |

## The steps

### 1. An address of our own: yes or no? (5 minutes)

`thewaypraise.vercel.app` is a free place on an address that thousands of websites share. Google's John Mueller said in January 2026 that such free addresses attract a lot of spam, and that this makes it harder,
not impossible, for a good site among them to be [noticed](https://www.seroundtable.com/google-warns-free-subdomain-hosts-40783.html). (He named no company.) Google also prints "Vercel" now and then as the name
of a site there. An own address does not lift the rank by itself. But it is best decided **before** the address stands in ten places, and today it stands in almost none.

Recommended: **thewaypraise.org** at Porkbun, $7.98 for the first year and $11.84 a year after that. Not `.church`: cheap at first, then $52 a year. What to watch when buying, and everything after it: [DOMAIN.md](DOMAIN.md).
If it is not decided this week, start all the steps below with `thewaypraise.vercel.app`; the address can still move later, with a little more work.

### 2. Google Search Console (20 minutes; it need not wait for anything)

1. Sign in with the church's Google account and open <https://search.google.com/search-console/welcome>.
2. Take the box **URL prefix** (not "Domain") and enter `https://thewaypraise.vercel.app/`.
3. Choose **HTML tag**, copy the whole line (`<meta name="google-site-verification" …>`) and send it to Claude. It is no secret. Then press **Verify later**.
4. Claude puts the line into `index.html`, right below `<meta name="color-scheme">`, and publishes. It stays there for good: Google looks for it again now and then.
5. Back in Search Console: **Verify**. Then **Sitemaps**: enter `sitemap.xml`, **Submit**.
6. Paste these one after the other into the bar at the top and press **Request indexing**, once each:
   - `https://thewaypraise.vercel.app/`
   - `https://thewaypraise.vercel.app/visit`
   - `https://thewaypraise.vercel.app/about`
   - `https://thewaypraise.vercel.app/calendar`
   - `https://thewaypraise.vercel.app/watch`
   - `https://thewaypraise.vercel.app/sister-churches`
7. Under **Settings → Search generative AI** leave the choice on "Include my site's links and content …", as it is: without it the church cannot appear in Google's AI answers.

**To see that it worked:** after a week, search Google for `site:thewaypraise.vercel.app`. It lists the pages Google knows. If the church gets an address of its own, add that one in the same way.

### 3. Google Business Profile (about an hour, then up to 5 working days; the biggest effect of all)

It needs the first three answers above. Use the same Google account as for Search Console: Google then sometimes confirms a profile at once.

First look at <https://www.google.com/maps> whether the church is there already. If so: **Claim this business**. Never make a second profile, and never touch the one of another
church at the address. If not, open <https://business.google.com/add>:

| Field | What to enter |
|---|---|
| Name | exactly as on the sign: no "Austin", no "church" added |
| Category | Non-denominational church; if it is not offered, Church |
| Address | 11010 Georgian Dr, Austin, TX 78753; the pin by hand, on the southern building (question 3 above) |
| Website | the church's address (never the Facebook page) |
| Hours | none: **Open with no main hours**. Many guides for churches say to enter the service times here; Google's own rule says not to |
| Opening date | the month and year the church began |
| Description | the long text below |
| Social profile | `https://www.facebook.com/thewaypraise` |
| More | free parking: yes. Wheelchair: leave it open until somebody has tried it |
| Logo | <https://thewaypraise.vercel.app/images/logo/the-way-480.jpg> |
| Photos | the sign, the building from the parking lot, the door, the parking lots, the room, the band. Nobody's face without their yes, no child without the parents' yes |

Google then checks that the church is really there, usually by a **video**. It is filmed at the church, on the phone, inside the profile itself: **Get verified → Business video → Next → Start recording**. (Google takes
no film made earlier with the camera, so the sign has to be up before.) One take of at least 30 seconds: the street sign or the number, the building, the church's name so that it can be read, unlocking the door, the room,
a door only the church can open. No faces, no papers with numbers. The answer comes within 5 working days, and it can take up to 30 days until the church shows steadily. Do not change the name, the address or the
category in the meantime.

When it is there: press **Share**, copy the link and send it to Claude. "Get Directions" on the site then leads to the church itself (`address.mapsUrl` in `church.json`, and `hasMap` and `geo` in `src/lib/searchData.ts`; the
sister churches keep theirs). Once a week, **Posts → Add post → Event**: "Sunday Worship", 9:00 to 10:30am, with a button to Plan Your Visit; special services about two weeks ahead.

**If Google says no:** read the reason, film again and show what was missing. If it takes the church for a copy of another one here: several churches at one address may each have a profile when their names and signs are
clearly different; send photos of both signs. A suspended profile can be appealed **once**: first gather the paper and the photos of the sign, then <https://support.google.com/business/?p=manage_appeals>. If that is refused too, you can still ask for
one more review with further papers.

### 4. The places that already know us (10 minutes)

- **Facebook page:** `https://thewaypraise.vercel.app` under **Links**; under **About → Details** the address with its pin on the right building, and a category such as nondenominational church. Then a post to pin: "Our new website
  is here: https://thewaypraise.vercel.app . You will find our service times, what to expect on your first visit, and how to get to us." The first line of the page says neither where nor when the church meets. The 98
  characters below would, but the mission sentence stands there today: only with the church's yes.
- **From the next live service on**, a title that people can find: "Sunday Worship, January 3, 2027 | The Way Praise and Worship, Austin TX".
- **GitHub:** the public project page is what a search for the church's full name finds today, and its **Website** field still leads to the old address. On `github.com/gjraper/TheWayWebsite`: the gear beside **About** → **Website** → the new
  one. Leave the project public until Google knows the site.
- **Sister churches:** "We have a new website, and you are on it: https://thewaypraise.vercel.app/sister-churches . Would you put https://thewaypraise.vercel.app on your website or Facebook page too?"
- **From the front:** say the full name and the address on Sundays, and print them with a QR code on whatever people take home.

### 5. Bing and Apple (10 minutes)

- <https://www.bing.com/webmasters> → **Import** from Search Console, and once the profile is there <https://www.bing.com/forbusiness> → **Import Google Business Profile**. That also covers Yahoo and much of DuckDuckGo.
- On an iPhone: Maps → at the very bottom **Report an Issue** → the place is missing. Siri uses that map.

### 6. Free church directories (25 minutes for all five)

Look first whether the church is listed already; then claim that entry. Always the same name, address and website. Never pay.

1. [MissionATX](https://data.missionatx.org/corrections/), the list of churches in Austin: "Tell us about a missing organization"
2. [NearFaith](https://www.nearfaith.com/add-church)
3. [Yelp](https://biz.yelp.com), category Churches. (Never ask anybody for a review there: Yelp punishes it)
4. [FaithScout](https://faithscout.com/submit)
5. [Church Directory USA](https://churchdirectoryusa.com/submit)

If there is time left: [USA Churches](https://www.usachurches.org/addlisting.htm) and [FaithStreet](https://www.faithstreet.com/start) (the last one we could not open ourselves).

### 7. Reviews, once the profile is there

In the profile: **Read reviews → Get more reviews → Copy**. Send the link to everybody who comes, not only to those you know are happy: "Would you help others find our church? You can leave an honest review
here. It is entirely up to you." Never offer anything for one, never ask inside the building, and the pastor, staff and their families do not write any.

### 8. Something real, now and then

- **The Sunday message.** Facebook deletes live recordings after 30 days. Download the ones worth keeping before that, cut out the message, upload it as an ordinary video (a YouTube channel in the church's name is
  best), and add it to the list on Watch & Listen (title, date, speaker, Bible reading, link). A good title for the video: "<title of the message> | <Bible reading> | The Way Praise and Worship".
- **A page for Easter** (March 28, 2027) at `/easter`, online by February 14, and one for Christmas Eve at `/christmas-eve`. Both keep their address from year to year. By the end of January Claude needs from the church: the hour, what is
  special that day, whether it is on Facebook Live, a photograph, and whether there is a Good Friday service.
- **Event calendars** once the Easter page is there: [Community Impact](https://communityimpact.com/calendar/submit/), and the [Austin Chronicle](https://calendar.austinchronicle.com/austin/Events/AddEvent) by March 15.
- **Questions only this church can answer**: "May I be baptized here?", "Does the pastor marry couples who are not members?", funerals. We found no small church in north Austin with a page on these. First as answers on Plan Your Visit, in the
  pastor's words. This is what "a post for every street" wants to be: something people really look for, and nobody else has.

## In which order

| By | What |
|---|---|
| December 31 | an own address or not, Search Console, Facebook, GitHub, the questions at the top |
| Middle of January | sign and permission, Business Profile with its video, Bing, Apple, the directories, the first message as a video that stays |
| January 21 | the first look into Search Console: which pages does Google know? |
| January 31 | answers and a photograph for Easter |
| February 14 | the Easter page is online |
| After Easter | look up which words people really searched for, and change a title only if the numbers say so |

## Texts to paste

Every fact stands on the website. If one changes there, change it here and in the profiles.

| Characters | Text |
|---|---|
| 98 | Nondenominational church in Austin, TX. Sundays 9 to 10:30am, in person and live. All are welcome. |
| 140 | Nondenominational church in north Austin. Worship every Sunday, 9:00 to 10:30am, at 11010 Georgian Dr and on Facebook Live. All are welcome. |
| 291 | The Way Praise and Worship is a nondenominational church in north Austin. We gather every Sunday from 9:00 to 10:30am at 11010 Georgian Dr, Austin, TX 78753, and live on Facebook. Lively worship with a band and choir, a message from the Bible, free parking. Come as you are. All are welcome. |
| 692, for Google | The Way Praise and Worship is a nondenominational church in north Austin. We draw inspiration from Methodist, Baptist, and Pentecostal beliefs, and all are welcome. We gather every Sunday from 9:00 to 10:30am for worship and a message from the Bible that speaks to everyday life. Our worship is lively and heartfelt, with a band and choir. You will see everything from jeans to Sunday best. Children are welcome in the service with their families. Parking on site is free, and there is no sign-up. Our service is in the main building, the largest one. If you cannot be there in person, the whole service is streamed on Facebook Live. Our pastor, Anthony, is glad to pray with anyone who asks. |

## What does harm

- **A page or post for every street, quarter or town of Austin.** Google calls pages made for searches and not for people spam, and can push the whole site down or take it out.
- Lists of places or services in texts, titles or picture descriptions; words only Google can see; posts written by a machine to fill a week.
- Bought links, bought or rewarded reviews, "listing in 100 directories", anybody who promises first place.
- Words added to the name at Google ("…, Church in Austin"): the profile can be suspended.

## What the site does

For whoever works on the code. All of it happens by itself, except the last but one:

| What | Where |
|---|---|
| Title and description of every page | `page.search?`, `page.title` and `page.description` in `src/content/data/*.json`; Home: `site.kind` and `home.json` |
| Who we are, for machines (name, address, Facebook) | `src/lib/searchData.ts`, only in the finished pages. No list of services: Google takes [events](https://developers.google.com/search/docs/appearance/structured-data/event) only from a page about one single event, such as Easter |
| `sitemap.xml` and `robots.txt` | made after the build from the finished pages (`scripts/postbuild.mjs`), so they always agree with them |
| One address: the older `vercel.app` name leads to the new one | `redirects` in `vercel.json` |
| Telling Bing and the others that pages have changed | by hand, after every publishing: `npm run tell-search` (not Google: it does not take part) |
| A picture for shared links | `usePageMeta()`: the page's own photograph, or the one on Home (not a sister church's own: that would need their yes) |

## Sources

Google: [adding a site](https://support.google.com/webmasters/answer/34592), [HTML tag](https://support.google.com/webmasters/answer/9008080), [asking for a visit](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl),
[who may have a profile](https://support.google.com/business/answer/13763036), [rules for profiles](https://support.google.com/business/answer/3038177), [several at one address](https://support.google.com/business/answer/12756178),
[the video](https://support.google.com/business/answer/14271705), [appeals](https://support.google.com/business/answer/4569145), [what decides the place on the map](https://support.google.com/business/answer/7091),
[reviews](https://support.google.com/contributionpolicy/answer/7400114), [spam](https://developers.google.com/search/docs/essentials/spam-policies), [the site's name](https://developers.google.com/search/docs/appearance/site-names) ·
Facebook: [live recordings](https://about.fb.com/news/2025/02/updating-our-facebook-live-video-storage-policy/) · Bing: [import](https://blogs.bing.com/webmaster/2019/9/Import-sites-from-Search-Console-to-Bing-Webmaster-Tools/) ·
Apple: [a missing place](https://support.apple.com/en-us/108924)
