# dalew.com backlog

Plan: fresh personal site (2026-12-03, revised 2026-12-04). Positioning: independent maker of games, AI helpers and
tools, open to building for others ("tell me the problem, I'll build the thing that fixes it"). Dark dashboard
design, separate pages per tab, full SEO and social treatment (web-standard "Public sites"). Rich personal side.
Nothing goes to prod before the owner approves a preview (AGENTS.md).

## Done (branch `worktree-redesign`)
- DW-1 Warm-light design (2026-12-03). Replaced: owner preferred dark dashboard
- DW-2 Dark dashboard design system (Inter + JetBrains Mono, cyan/lime/amber status). Done
- DW-3 Separate pages: /, /projects (+ filters), /projects/[slug], /work-with-me, /about, /now, /resume. Done
- DW-4 SEO: per-page title/description/canonical, OG cards (next/og), Twitter tags, JSON-LD (Person+WebSite on
  every page, breadcrumbs, SoftwareApplication, Service+FAQPage, ProfilePage), sitemap, robots, manifest, icons,
  rel="me", old-anchor redirects. Done
- DW-5 GA4 behind NEXT_PUBLIC_GA_MEASUREMENT_ID (off until the owner gives an ID); generate_lead and
  select_content events; owner opt-out with ?owner=1. Done
- DW-6 Resume: indexable, print/PDF button, ":8443" bullet retired in talent-agent (#38). Done
- DW-7 docs/whats-new.md, this backlog, `scripts/check-public.sh` leak guard. Done
- DW-8 Home: whoami card at the top (big headline removed); live photo tool (shared photo-framer, one-time admin
  links, sessions, photo in DALEW_DATA_DIR, photo on the home/About share cards); `npm test`. Done

## Waiting on the owner
- DW-10 Upload a headshot with the Admin tools (admin link from `scripts/admin-link`)
- DW-11 GA4 measurement ID (or stay without analytics)
- DW-12 Contact: hello@dalew.com alias, or keep the Gmail
- DW-13 "Boatie" or "Boaty McBoatface"
- DW-14 Echo Nest dates: concurrent with StudentUniverse, or a typo?
- DW-15 Read the new About, Now and project texts for anything to correct

## Next
- DW-20 Screenshots on project pages: public live sites only, via `scripts/projects-sync`. Done
- DW-21 /updates page + new-release notice from docs/whats-new.md (whats-new package)
- DW-22 /notes + /rss.xml (build logs, "how I work with AI")
- DW-23 `npm run share <slug>`: LinkedIn, X and Instagram drafts (no auto-posting)
- DW-24 GitHub profile README (dalew75/dalew75), re-pin real repos (drop pap3rs)
- DW-25 Profile copy pack: same photo, bio and link on X, LinkedIn, Instagram, GitHub, Substack
- DW-26 After launch: Google Search Console (verify, submit sitemap), test shared links, add to site-check runs
- DW-27 ESLint config so `npm run lint` runs non-interactively
- DW-30 Admin: keep the original photo (admin-only link), public copy 256 px. Done
- DW-31 Work With Me request form (Guided + Terminal tabs) → owner notifications via nats-bridge, saved in leads.jsonl, listed in Admin. Done; needs the owner's bridge token (`bin/bridge-token dalew-contact …`) to notify
- DW-32 Projects picked and ordered in Admin from the synced project list (`scripts/projects-sync`), thumbnails, generated pages. Done
- DW-33 Header social icons (X, LinkedIn, Facebook, Instagram, Substack, GitHub; footer same order). Done
- DW-34 Sports downplayed: About bullets only; games moved behind apps and AI everywhere. Done
- DW-35 Write-ups (content/projects/<slug>.md, `repo:` field) for picked projects that only have a generated page
- DW-28 If a third site needs owner admin, move the admin-link/session code into a shared package
- DW-29 Live nginx: apply `client_max_body_size 25m` and the `/admin/` no-log block from droplet `nginx/dalew-website`
  (sudo; at go-live)
