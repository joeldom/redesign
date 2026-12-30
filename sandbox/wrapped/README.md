# 2026 Wrapped

> A private-by-default personal time capsule: the year as it actually felt, assembled from moments, media, people, culture, and the things worth keeping.

**Status:** First working pass / research ledger in progress  
**Page:** https://joeldom.github.io/redesign/sandbox/wrapped/  
**Source branch:** gh-pages  
**Primary data:** [data/2026.json](./data/2026.json)

## What this is

2026 Wrapped is not a productivity report. It is a personal archive and an annual story.

The experience combines two complementary forms:

1. **A chronological timeline** — Kickstarter-style month dividers and alternating milestone cards, following the timeline treatment in [sandbox/writing](../writing/). It gives the year a readable sequence without requiring every moment to have an exact date.
2. **A curated yearbook** — favorites, superlatives, artifacts, recurring themes, and small collections that do not naturally belong to one date.

The project should feel like a time capsule with a little bit of Spotify Wrapped's editorial energy, but without forcing every part of a person's life into rankings or statistics.

## Content model

Keep the data model flexible. Every entry should be able to exist on its own and, where relevant, connect to other entries.

| Type | Purpose | Examples |
|---|---|---|
| Event | A moment with a known or approximate date | Trip, launch, concert, life change, news event |
| Selection | A favorite or superlative that represents a period | Song of the year, favorite game, best clip |
| Artifact | A thing worth keeping | Screenshot, photo, video, message, meme, emote, link |
| Statistic | A number with a source or clear method | Listening time, games completed, miles traveled |
| Theme | A recurring idea or mood | A running joke, obsession, visual motif, phrase |
| Person / Community | Someone or somewhere that shaped the year | Friends, creators, groups, online communities |

Artifacts can attach to Events, Selections, Themes, or People. A favorite song can be a Selection with an album-cover image and a Spotify link; a clip can be an Artifact attached to a particular month or inside-joke; a trip can be an Event with several photos.

### Temporary X embed experiment — review before keeping

**Status: provisional / may revert.** The February 27 Resident Evil Requiem entry is intentionally duplicated for a side-by-side test of the Grace Ashcroft post from @LuxBoutiqueAI:

- Original entry, `feb-requiem`: retains the existing X post iframe renderer.
- Test entry, `feb-requiem-embed-test`: uses the supplied X blockquote embed markup and loads `https://platform.x.com/widgets.js`.

This is a comparison, not a permanent content decision. Check the visual quality, loading behavior, responsiveness, and whether the native embed is reliable. The number of posts for which we can obtain full embed code is unknown. If maintaining embed code per post is impractical, revert the duplicate/test entry and keep the iframe renderer as the consistent fallback; the existing `tweet` media type remains supported. The duplicate is tagged **Embed test · review / revert** in the timeline so it is easy to identify and remove.

### Media container

Media belongs inside an entry's `media` object. Keep the original source in `src`; the renderer decides how to present it based on `type`. An entry can hold multiple media items, so a single moment can contain a YouTube clip, a 7TV emote, screenshots, and GIFs together. The card stays compact until its **Show details & media** control is opened.

```json
"media": {
  "items": [
    {
      "type": "youtube",
      "provider": "youtube",
      "src": "https://www.youtube.com/watch?v=VIDEO_ID",
      "title": "The original clip",
      "caption": "The moment worth keeping"
    },
    {
      "type": "emote",
      "provider": "7tv",
      "src": "https://cdn.7tv.app/emote/EMOTE_ID/4x.webp",
      "sourceUrl": "https://7tv.app/emotes/EMOTE_ID",
      "alt": "7TV emote name",
      "caption": "The chat reaction"
    },
    {
      "type": "gif",
      "src": "https://media.example.com/clip.gif",
      "alt": "Description of the GIF"
    },
    {
      "type": "tweet",
      "provider": "x",
      "src": "https://x.com/ACCOUNT/status/POST_ID",
      "title": "Original post",
      "caption": "Why this post mattered"
    }
  ]
}
```

Supported media types in this renderer:
- `youtube` / `video`: `src` is a YouTube watch, short, embed, or youtu.be URL. The renderer extracts the video ID and embeds it using YouTube's privacy-enhanced domain.
- `emote`, `gif`, `image`: `src` is a direct HTTPS image URL. For 7TV, use the CDN image URL as `src` and keep the emote's 7TV page in `sourceUrl`.
- `tweet`, `twitter`, `x`: `src` is the original X/Twitter post URL (for example, `https://x.com/account/status/POST_ID`). The renderer uses the lightweight post iframe; if `sourceUrl` is omitted, the original post URL is automatically shown below it.
- `tweet-embed`: experimental native X blockquote embed. Supply `text`, `author`, `dateLabel`, and `sourceUrl`; the page loads X widgets to transform the blockquote. This is currently a one-off test, not yet the default approach.
- Optional `title`, `alt`, `caption`, and `sourceUrl` provide accessible labels, context, and an original-source link.

The container is intentionally provider-extensible: a future provider can add a renderer without changing the entry shape. Only HTTPS media sources are rendered; unsupported or malformed items are skipped. The current page is a public static prototype, so do not place private or account-restricted media URLs in the repository. Prefer stable, publicly accessible media URLs or locally hosted assets.

### Suggested entry fields

- \`id\`: stable unique identifier.
- \`date\`: exact ISO date when known; null when unknown.
- \`dateLabel\`: human-readable date or approximate period.
- \`month\`: month number, used for the timeline grouping.
- \`category\`: primary content category.
- \`type\`: event, selection, artifact, statistic, theme, or person.
- \`title\` and \`summary\`: short editorial framing.
- \`detail\`: optional longer context.
- \`tags\`: secondary labels for filtering and cross-referencing.
- \`media\`: optional image, video, audio, or embed reference.
- \`links\`: optional source or destination links.
- \`visibility\`: private, unlisted, or public (future publishing model; not enforced by static GitHub Pages).

Do not invent exact dates to make a card fit. Month-level, season-level, and “sometime this year” entries are valid.

## Category map — first pass

Categories are intentionally broad. Add, merge, or split them as the archive develops.

### Personal life
- Personal milestones and turning points
- Friends, family, relationships, and communities
- Places, trips, outings, and local discoveries
- Home, routines, objects, purchases, and little upgrades
- Food, restaurants, recipes, and memorable meals
- Messages, conversations, notes, letters, and quotes
- Unexpected moments, coincidences, and “you had to be there” stories

### Media and culture
- Music: favorite song, album, artist, playlist, discovery, concert
- Film and television: favorite watch, scene, character, quote
- Games: releases, playthroughs, multiplayer nights, favorite characters, achievements
- Books, articles, podcasts, creators, streams, and videos
- Internet culture: memes, viral moments, trends, running jokes
- Clips, emotes, chat moments, screenshots, and saved posts

### Creative and work
- Design and development milestones
- Projects shipped, prototypes, experiments, and ideas
- Career moments, interviews, collaborations, and learning
- Personal website / sandbox changes and creative artifacts
- Tools, software, hardware, and technology discoveries

### World around the year
- Major world and U.S. news
- Elections, policy, court decisions, and public institutions
- Wars, diplomacy, protests, and humanitarian events
- Weather, natural disasters, and unusual environmental events
- Sports, tournaments, records, and cultural ceremonies
- Space, science, and technology milestones
- Notable deaths and cultural remembrance

### Internet memes and viral moments
- **September 18; trend roundup September 25 — Crying Pigeon with a Gun.** A pigeon holding a gun while crying became a reaction image for feeling overwhelmed, upset, or like everything keeps going wrong. [September 25 trend roundup](https://www.socialketchup.in/whats-trending/trend-round-up-12575091) · [X account cited in the roundup](https://x.com/Kamoportal)
- **August 21; viral in late September / early October — Knight Cat.** The AI-generated kitten in silver armour holding an oversized sword in a foggy, windswept field became a reaction meme about being small but holding your ground. It originated in @sickmanai's Kitten vs. Dragon series. [Creator account](https://www.instagram.com/sickmanai/) · [Trend background](https://renoise.ai/blog/knight-cat-meme-explained)
- **Late October / November — Podcat.** A cat meowing into a microphone became a cat-podcast reaction template. The @MyPodcat account is a fan-made community account, not the original cat owner. [Podcat account](https://x.com/MyPodcat) · [X trend](https://x.com/i/trending/2115564813942497617)


### Legal and court cases
- **July 27 – September 4 — Lindsay Clancy trial.** The Massachusetts murder trial ended in a mistrial after the jury could not reach a unanimous verdict. A mistrial is neither a conviction nor an acquittal; a retrial was scheduled for 2027. [2026 trial archive](https://clancy.courtdaemon.com/trial/)
- **September 16 onward — Cornell Seven case.** A former Cornell student filed a civil lawsuit alleging sexual assault involving seven former students and the Chi Phi fraternity. The district attorney reopened the criminal review later in September, and a special prosecutor was appointed. The allegations remain disputed; no criminal charges had been filed as of December 19, 2026. [The Washington Post](https://www.washingtonpost.com/education/2026/10/12/defendants-lawyer-cornell-case-asks-judge-put-limits-public-statements/) · [People](https://people.com/da-reopens-alleged-cornell-gang-rape-case-says-office-never-saw-frat-group-chat-12145571)

### The Wrapped layer
- Top 5 / top 10 lists where a ranking is genuinely useful
- Best of the year / most replayed / most revisited
- Most unexpected discovery
- Most-used phrase, emoji, emote, or reaction
- Most memorable screenshot or saved artifact
- “If this year had a soundtrack / title / color / character…”
- The recurring side quest, rabbit hole, or obsession
- The thing that seemed small at the time but became important
- A year-in-review collage and a closing note to future self

## Timeline: 2026 public-event research ledger

This is a starter chronology of notable events that could provide context around personal memories. It is deliberately not a complete history of 2026. Entries are sourced, summarized, and tagged so more material can be inserted without changing the page structure.

**Editorial rule:** public events are context, not a substitute for personal memories. The final Wrapped should give the most visual and narrative weight to the moments that mattered to the person whose year is being remembered.

### Origin / curation

Every timeline item has an `origin` value:

- `curated` — explicitly requested or selected by Joel for inclusion.
- `generated` — independently identified and suggested by the assistant, not specifically requested.

This records how an item entered the list. It is separate from `type`, `category`, `tags`, and research `status`; the name and allowed values can evolve as the tagging model develops. The page displays the value as a small editorial marker.

### January
- **Jan 3 — U.S. operation in Venezuela / Nicolás Maduro captured.** A major geopolitical story at the start of the year. [HISTORY: 2026 events](https://www.history.com/articles/2026-events)
- **Jan 24–26 — Major January winter storm.** NOAA Weather Prediction Center storm summary; useful as a regional weather marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Jan 30 — DOJ publishes a major Epstein-files release.** DOJ said the publication included more than three million additional pages, with the combined production reaching nearly 3.5 million pages. Treat this as a document-release milestone, not proof that every allegation in submitted material is true. [U.S. Department of Justice](https://www.justice.gov/opa/pr/department-justice-publishes-35-million-responsive-pages-compliance-epstein-files)
- **Jan 30 — Catherine O’Hara dies.** Notable loss in film and television. [CBS News: notable deaths of 2026](https://www.cbsnews.com/pictures/notable-deaths-in-2026/)
- **Jan 10 — Bob Weir dies.** Music remembrance marker. [AP year in review](https://apnews.com/article/55f9ad88ad226ab3f8366a469ff209f5)

### February
- **Feb 27 — Resident Evil Requiem (RE9) launches.** Capcom's ninth mainline Resident Evil entry releases worldwide. [Capcom launch announcement](https://www.gamespress.com/en-US/The-Wait-Is-Over-Resident-Evil-Requiem-Launches-Today) · [Capcom sales update](https://www.capcom.co.jp/ir/english/news/pdf/e260316.pdf)
- **Mar 16 — Resident Evil Requiem passes six million units sold.** Capcom reports the fastest six-million sales milestone in the franchise. [Capcom](https://www.capcom.co.jp/ir/english/news/pdf/e260316.pdf)
- **Mar 22 — Resident Evil turns 30.** The franchise marks its 30th anniversary. [Capcom](https://www.capcom.co.jp/ir/english/news/pdf/e260316.pdf)
- **Feb 1 — Bad Bunny wins Grammy Album of the Year.** His Spanish-language album becomes the first to win the award. [HISTORY: 2026 events](https://www.history.com/articles/2026-events)
- **Feb 6–22 — Milano Cortina Winter Olympics.** Major global sports and culture moment; Norway topped the gold-medal table. [HISTORY: 2026 events](https://www.history.com/articles/2026-events)
- **Feb 17 — Jesse Jackson dies.** Civil-rights and public-life remembrance marker. [AP year in review](https://apnews.com/article/55f9ad88ad226ab3f8366a469ff209f5)
- **Feb 28 — U.S. and Israeli strikes on Iran begin; the Iran war starts.** This is the date meant by “the day the war started” in this first pass. The conflict's subsequent phases, pauses, and renewed fighting should be recorded as separate entries rather than compressed into one date. [UK Parliament briefing](https://commonslibrary.parliament.uk/research-briefings/cbp-11075/) · [UN report](https://digitallibrary.un.org/nanna/record/4129906/files/A_81_371-EN.pdf)

### March
- **Mar 15–17 — High Plains to Great Lakes blizzard.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Mar 19 — Chuck Norris dies.** Film and popular-culture remembrance marker. [CBS News: notable deaths of 2026](https://www.cbsnews.com/pictures/notable-deaths-in-2026/)

### April
- **Apr 1–10 — Artemis II crewed lunar flyby.** NASA's first crewed Artemis flight launched April 1 and splashed down April 10. [NASA mission page](https://www.nasa.gov/mission/artemis-ii/)
- **Apr 3–5 — Early-April and North Central U.S. winter storms.** NOAA recorded separate storm summaries. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)

### May
- **May 6 — Ted Turner dies.** Media and broadcasting remembrance marker. [AP year in review](https://apnews.com/article/55f9ad88ad226ab3f8366a469ff209f5)
- **May 17 — WHO declares the Bundibugyo Ebola outbreak in DRC and Uganda a public health emergency of international concern.** A major global-health event; keep the wording aligned with WHO's declaration. [WHO statement](https://www.who.int/news/item/17-05-2026-epidemic-of-ebola-disease-in-the-democratic-republic-of-the-congo-and-uganda-determined-a-public-health-emergency-of-international-concern)
- **May 6–7 — Late-season Colorado / Southeast Wyoming snowstorm.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)

### June
- **Jun 11 — FIFA World Cup opens in Mexico City.** The 2026 tournament is hosted across Canada, Mexico, and the United States, with 48 teams. [FIFA](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/estadio-azteca-mexico-city-host-opening-match-world-cup-2026)
- **Jun 2 — Onimusha: Way of the Sword release date announced for Sep 25.** This was later moved earlier to Sep 4. [PlayStation Blog](https://blog.playstation.com/2026/06/02/onimusha-way-of-the-sword-out-september-25-ps5-demo-out-today/) · [Capcom release-date update](https://www.gamespress.com/Onimusha-Way-of-the-Sword-Release-Date-Advances-to-September-4)
- **Jun 25 — GTA VI pre-orders begin.** [Take-Two / Rockstar announcement](https://ir.take2games.com/node/32311/pdf)

### July
- **Jul 4 — United States marks its 250th anniversary.** The semiquincentennial became a major national and cultural milestone. [U.S. Census Bureau](https://www.census.gov/about/freedom-250.html)
- **Jul 8 — Fighting in the Iran war resumes after the earlier pause.** Keep this distinct from the February start date. [HISTORY: 2026 events](https://www.history.com/articles/2026-events)
- **Jul 15–18 — Heavy rainfall in the Texas Hill Country.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Jul 19 — FIFA World Cup final.** [FIFA tournament information](https://gpcustomersupportfwc2026.tickets.fifa.com/hc/en-gb/articles/28784380306717-7-When-and-where-will-the-opening-and-final-matches-of-the-FIFA-World-Cup-2026-be-held)

### August
- **Aug 12–17 — Ohio Valley and Midwest heavy rain / flooding.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Aug 25 — Dolly Parton dies.** Music and cultural remembrance marker. [Reuters year-end remembrance](https://www.reuters.com/obituary/notable-deaths-2026-2026-12-18/)
- **Aug 25–Sep 4 — Heavy rain associated with Moke.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)

### September
- **Sep 6–7 — Liquid Network loses roughly 4,000 BTC in a $320 million exploit.** An Elements / Liquid validation-software vulnerability enabled the withdrawal; about 3,400 BTC were later returned. This was a Liquid sidechain incident, not a compromise of Bitcoin's base protocol. [Reuters](https://www.reuters.com/technology/bitcoin-based-payments-and-settlement-network-liquid-network-says-320-million-withdrawn-hack-2026-09-07/) · [Blockstream incident assessment](https://blog.blockstream.com/liquid-network-security-incident-assessment)
- **Sep 12 — Dario Amodei publishes “We Must Pace the Frontier.”** Anthropic's CEO argues that frontier-model capability development should slow enough for safety work and independent evaluation to keep pace; he advocates pacing, not a blanket halt to research. [Essay](https://t.co/KZPgrjkpkY) · [Reuters](https://www.reuters.com/business/anthropic-ceo-urges-ai-companies-slow-model-development-2026-09-12/)
- **Sep 4 — Onimusha: Way of the Sword launches worldwide.** Capcom's long-running series returns with a new installment. [Capcom / Games Press](https://www.gamespress.com/en-US/Capcoms-Acclaimed-Action-Game-Onimusha-Way-of-the-Sword-Launches-World)
- **Sep 26–28 — September Nor’easter.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Sep 29–Oct 2 — Southwest to Central U.S. heavy rainfall.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)

### October
- **Oct 15 — Tesla teases a “flying” Roadster.** The reveal video features midair stunts and cold-gas thrusters. Treat the flight claims cautiously: the footage was real, but whether it demonstrated a production-ready flying car was disputed. [Tesla reveal video](https://www.youtube.com/watch?v=cvKIR-c1SsU) · [Snopes fact-check](https://autos.yahoo.com/ev-and-future-tech/articles/fact-check-real-videos-show-202800684.html)
- **Oct 29–30 — Binance suffers a record-setting crypto theft.** Blockchain analysis estimated that roughly $6.3 billion in digital assets were drained; the figure was an estimate, not a final audited loss. [Reuters explainer](https://www.investing.com/news/stock-market-news/explainergone-in-20-minutes-how-the-biggest-heist-in-crypto-history-unfolded-4986851) · [Chainalysis](https://www.chainalysis.com/blog/binance-exploit-latest-findings-and-response/)
- **Oct 11–23 — California and Four Corners heavy rainfall / flooding.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Oct 17 — Major protests and riots in France.** A significant political and social story in the year-end record. [HISTORY: 2026 events](https://www.history.com/articles/2026-events)
- **Oct 28 — Michael Caine and Dolores Huerta die.** Film and civil-rights remembrance markers. [CBS News: notable deaths of 2026](https://www.cbsnews.com/pictures/notable-deaths-in-2026/)

### November
- **Nov 12–13 — Global Microsoft 365 outage.** Outlook, Exchange Online, Teams, Copilot, and other services were disrupted for more than 24 hours. Microsoft attributed the incident to a latent software defect in networking gateway servers, compounded by load and reduced capacity. [Reuters](https://www.reuters.com/technology/microsoft-365-outlook-down-thousands-us-users-downdetector-shows-2026-11-12/) · [Post-incident report summary](https://www.365fanatic.com/m365-outage-12-november-2026-final-report/)
- **Nov 13 — FAA issues a nationwide ground stop.** A separate technical failure in the FAA's telecommunications infrastructure caused the disruption; the FAA said legacy equipment became unstable amid an unusually high volume of connection attempts. It was not caused by Microsoft's outage. [FAA Q&A](https://www.faa.gov/newsroom/nationwide-ground-stop-questions-and-answers)
- **Nov 17 — U.S. loses measles-elimination status after 26 years.** Public-health milestone reported by PAHO. [HISTORY: 2026 events](https://www.history.com/articles/2026-events)
- **Nov 19 — Grand Theft Auto VI launches worldwide.** Assuming “GT6” meant GTA VI; the official Rockstar announcement confirms the release date. [Rockstar Games](https://www.rockstargames.com/newswire/article/39akk424a9oo53/grand-theft-auto-vi-now-available)
- **Nov 25–27 — Thanksgiving storm affects the Midwest and eastern U.S.** NOAA storm-summary marker. [NOAA 2026 storm summaries](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)
- **Nov 28 — Mike Love dies.** Music remembrance marker. [CBS News: notable deaths of 2026](https://www.cbsnews.com/pictures/notable-deaths-in-2026/)

### December
- **Dec 1 — Michael Caine and Warren Buffett die.** Film and business remembrance markers. [Reuters year-end remembrance](https://www.reuters.com/obituary/notable-deaths-2026-2026-12-18/)
- **Dec 10 — The Game Awards 2026.** Major year-end games showcase and awards ceremony. The Game Awards' official category page should be used to confirm each winner; third-party winner summaries currently conflict on Game of the Year, so that result is flagged for verification rather than asserted here. [The Game Awards](https://thegameawards.com/categories/game-of-the-year) · [Game Informer recap](https://gameinformer.com/the-game-awards-2026/2026/12/10/every-winner-at-the-game-awards-2026)
- **Dec 12 — Lee Majors dies.** Television remembrance marker. [CBS News: notable deaths of 2026](https://www.cbsnews.com/pictures/notable-deaths-in-2026/)
- **Dec 17 — New Epstein Files Transparency Act II becomes law after Congress overrides a presidential veto.** This creates a new disclosure/legal chapter, but it does not mean another document batch was immediately published. [AP: new transparency law](https://apnews.com/article/b5d77102b2837956e3499536f892725f) · [AP: veto override](https://apnews.com/article/14fa6bd167f3d963478b39b570112299)

## Local / regional weather watch

Because the archive is personal, weather should not be limited to national headline storms. Add local events that changed daily life: Pittsburgh-area snow and ice, severe thunderstorms, flooding, heat, power outages, travel disruption, and unusual seasonal conditions.

The NOAA 2026 storm summary index is a useful national starting point. It lists major winter, rainfall, and flooding events throughout the year, including January winter storms, the March blizzard, Ohio Valley flooding in August, California / Four Corners flooding in October, and the Thanksgiving storm. [NOAA index](https://www.wpc.ncep.noaa.gov/storm_summaries/storm_summaries.shtml)

## What still needs collecting

These are deliberately prompts, not invented memories.

- **Music:** most-played song, album, artist, playlist, new discovery, concert, repeat-listening phase.
- **Games:** hours played, games completed, favorite release, multiplayer nights, best moment, funniest failure, most-used character.
- **Streaming / internet:** favorite Twitch streams, creators, clips, chat moments, emotes, memes, viral rabbit holes.
- **Film / TV:** favorite movie, series, episode, scene, quote, comfort rewatch.
- **People:** memorable conversations, new friends, reunions, communities, collaborators.
- **Places:** trips, local spots, restaurants, venues, new routes, places revisited.
- **Personal milestones:** changes, decisions, firsts, endings, routines, small wins, difficult periods worth acknowledging.
- **Creative / work:** projects, shipped work, experiments, career changes, portfolio milestones, tools learned.
- **Artifacts:** photos, screenshots, voice notes, messages, saved posts, links, playlists, videos.
- **Numbers:** listening stats, game time, books, shows, miles, photos, posts, project counts — only when there is a real source or an honest estimate.
- **Recurring motifs:** phrases, jokes, objects, characters, colors, obsessions, side quests.
- **The closing frame:** one sentence to future self; what should not be forgotten; what should be left behind.

## Privacy and publishing

The intended experience is **private-by-default**, but the current GitHub Pages implementation is public. Do not put private messages, personal photos, private account exports, identifying details, or sensitive personal records into the repository.

For this first pass:
- Use public historical context and clearly labeled collection prompts only.
- Keep personal entries as local planning notes until a real private storage / access model is chosen.
- Do not add OAuth buttons that imply authentication works.
- Do not describe a public GitHub Pages URL as private or unlisted security.
- A later version can separate a public teaser from a private archive, or move the personal data to an authenticated backend.

## How to add more content

Add a new object to \`data/2026.json\` rather than hand-authoring another timeline card in HTML. Keep the schema stable and make new categories data-driven.

A typical event:

~~~json
{
  "id": "2026-04-artemis-ii",
  "date": "2026-04-01",
  "dateLabel": "April 1–10, 2026",
  "month": 4,
  "category": "World",
  "type": "event",
  "origin": "generated",
  "title": "Artemis II circles the Moon",
  "summary": "NASA's first crewed Artemis flight launches and completes a lunar flyby.",
  "detail": "A major spaceflight milestone for the year.",
  "tags": ["NASA", "space", "science"],
  "links": [
    { "label": "NASA mission", "url": "https://www.nasa.gov/mission/artemis-ii/" }
  ],
  "visibility": "public",
  "status": "researched"
}
~~~

Use \`status: "researched"\` for externally sourced public events, \`"needs-check"\` where details conflict, and \`"collect"\` for personal prompts awaiting material.

## Project structure

~~~text
sandbox/wrapped/
├── README.md
├── index.html
├── wrapped.css
├── wrapped.js
└── data/
    └── 2026.json
~~~

The page is a static HTML/CSS/JS experiment, reusing the Issues page's visual system and filtering / detail patterns while adapting the timeline structure from Writing. Keep the data separate from presentation so another year can be added without duplicating the page.

## Presentation and responsive reconciliation

The Wrapped page is based on the Issues page, but the shared visual language has drifted between the implementations. Treat this as part of the broader page-style reconciliation tracked in [Issues & Work — issue #56](https://github.com/joeldom/redesign/issues/56).

The reconciliation pass should:

- Compare Wrapped, Issues, and the main Index against the shared Style Guide and existing site CSS.
- Normalize typography, especially font sizing and hierarchy across page titles, section headings, card titles, body copy, metadata, labels, and controls. Use the established type scale rather than introducing another set of page-specific sizes.
- Reconcile related spacing, colors, borders, radii, buttons, pills, filters, and card treatments. Reuse existing variables and patterns where practical; retain intentional differences in each page's layout and purpose.
- **Give the search/filter area a deliberate mobile breakpoint on all three pages.** At narrow widths, the search input should move onto its own row and take the full available width. The Type select and Stage select should sit together on the row below, alongside the results-count/number summary in a shared, balanced filter area. Keep the controls legible and usable without horizontal overflow, awkward wrapping, or one control being squeezed into an unusable width. Preserve the existing desktop arrangement where it works; this is a responsive reflow, not a redesign of the filter system.
- Review the Wrapped timeline cards and other entry items at mobile widths. Fix overflow, cramped or inconsistent spacing, awkward text wrapping, media sizing, and controls that become difficult to use on narrow screens.
- **Keep the timeline's vertical connector line behind the timeline items/cards**, so it reads as a continuous background spine and never draws over, cuts through, or visually competes with the item surfaces. Check stacking order and layering at desktop and mobile widths.
- **Show the year once at the month-divider level.** Do not repeat the year alongside the month label in the timeline divider.
- **Use compact month-and-day dates on individual timeline entries** (for example, “Jan 12”), without repeating the year in each item. The year is already established by the timeline context/divider and is redundant at item level.
- Check expanded details and embedded media as well as the collapsed card state; responsive behavior must hold in both.
- Test representative narrow, medium, and desktop widths after the changes.

This is a focused consistency and responsive-quality pass, not a request to flatten the three pages into identical layouts or rebuild the Wrapped experience.


## Open questions for the next pass

1. Does “GT6” mean **GTA VI**, or did you mean another title?
2. When you said “the day the war started,” I interpreted that as **February 28, 2026 — the Iran war**. Confirm if you meant a different conflict.
3. Should the final archive include a public world-events timeline alongside the personal one, or should public events remain background context only?
4. Which personal sources are available to mine later: Spotify, Steam / PlayStation / Xbox, Twitch, Discord, Google Photos, camera roll, calendar, browser bookmarks, purchase receipts, or social accounts?
5. Should the visual story lean more toward Spotify Wrapped, a personal scrapbook, a timeline journal, or a mix?
6. Is the final 2026 Wrapped strictly personal/private, or do you want a public-facing edition with selected artifacts?

---

**Working principle:** preserve the weird little things. The best part of a year is rarely the part that looks impressive in a dashboard.
