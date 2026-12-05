# dalew.com timeline

The project's history: where it came from, its milestones, and a dated line for every finished task.
`project-stats dalew.com` reads this file, so keep the formats exact. Append with the shell, never rewrite old
lines. Public repo: dates only, no clock times.

## Origin

- **Conceived:** 2023-05-03 (estimated) · personal website
- **First commit:** 2023-05-03 · 70416c1
- **First working version:** 2023-05-03 · e488454 · static HTML site with socials (now in `archive/html/`)
- **First deploy:** 2023-05-03 (estimated) · e488454 · static site; on the combined droplet via `site-deploy` since 2026-11-19 (44022ee)
- **Why it started:** a personal home page
- **Came from / replaced:** none

## Milestones

| Date | Milestone | Commit | Notes |
|---|---|---|---|
| 2023-05-03 | first working | e488454 | static HTML (backfilled) |
| 2026-01-21 | rewrite | 7078360 | old static site removed, Next.js app (backfilled) |
| 2026-11-19 | first deploy | 44022ee | deploys through dalew75/droplet `site-deploy` (backfilled) |
| 2026-11-24 | warm-standby deploys | b145619 | stage in a second slot, promote in seconds |

## Timeline

- 2023-05-03 · feat · Static personal site: socials, centered layout · e488454 (backfilled)
- 2026-01-21 · pivot · Removed the static site files; Next.js app router site · 7078360 (backfilled)
- 2026-11-19 · feat · OAuth client metadata for the aiengineerjobs poller; deploy via droplet site-deploy · 7c0ca2b, 44022ee (backfilled)
- 2026-11-24 · deploy · Zero-downtime side builds (NEXT_DIST_DIR) · 2812ded (backfilled)
- 2026-11-24 · milestone · Warm-standby slots: /api/health with slot + sha, stage/peek/promote/rollback; cut over to slot b (switch took 4 s) · b145619, droplet 23cc921
- 2026-11-24 · feat · Security headers (nosniff, referrer policy, no framing), no X-Powered-By; first full slot cycle: stage 77 s, promote/rollback/promote 3–4 s each, 47/47 requests 200 · 8ef79cf
- 2026-12-03 · feat · Fresh site phase 1: warm-light design, new home (hero, projects, work with me, sports), resume port leak removed, leak guard; preview awaiting approval · - · ba60e5f
- 2026-12-04 · feat · Dark dashboard redesign: a page per tab (projects + case studies, work with me, about, now, resume), full SEO and social treatment (share cards, structured data, sitemap, robots, manifest, opt-in GA4); preview awaiting approval · 0cfb5f1
- 2026-12-04 · feature · dalew.com: whoami card up top, live profile photo tool (shared photo-framer, one-time admin links + sessions), photo standard · - · 246ff43
- 2026-12-04 · feature · dalew.com: admin-only original photo (256 px public copy, photo-framer 0.2.0 withSource), Work With Me request form (Guided + Terminal tabs) to owner notifications, Admin project picker from the synced project list with live-site screenshots, header socials, Chat featured and games/sports downplayed; review fixes (X-Real-IP, caps) · DW-30,DW-31,DW-32,DW-33,DW-34,DW-20 · 149cb91
- 2026-12-04 · feat · ssh dalew.com terminal app (help, work-with-me, about, now, projects, links) and one shared work-request module for the Guided, Terminal and SSH flavors; private test copy, port choice pending · - · fadf913
- 2026-12-04 · feat · Pictures for private apps on the projects list: review → approve → send (only approved, hash-checked pictures leave this computer); Hail, Vastward, Portal, Big Screen, reader, trading desk and voices captured for review
- 2026-12-04 · feat · Project pictures: click steps before a capture (close a pop-up, open a calmer screen); cleaner Big Screen and Reader pictures on the preview
