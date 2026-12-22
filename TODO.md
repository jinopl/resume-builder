# To do

## Done

- **v1.5.0** (2026-12-06): optional **Google Drive save**, plus the move to **https://resume.opsjp.in**. Details and follow-ups below.
- **v1.4.0**: **photo templates** (Profile, Banner) and an optional date of birth. The photo is not ATS-safe, so it only appears on those two templates; the ATS templates stay photo-free.
- **v1.3.0**: **Textbook Chapters** redesign (numbered chapters, contents rail, coaching boxes), download feedback, onboarding examples (experienced and fresher), and Check issues that jump to the right field.

## Gaps found in an end-user review (2026-12-06)

From using the live site as a new visitor on a laptop and a phone: starting from scratch, filling in details and a job, then trying Design, Check and the cover letter. Ordered by impact. **Top 5 for impact:** 1, 2, 3 + 4 (together), 7 and 10 (quick).

1. [ ] **Import an existing resume.** Most people already have a PDF or Word resume or a LinkedIn profile, but "Open saved file" only takes the app's own `.json`, so everyone starts by retyping. Idea: upload an old PDF (or a LinkedIn "Save to PDF"), extract the text with pdf.js in the browser, and fill in what can be recognised (name, email, phone, headings, dates), for the user to check. Nothing is uploaded.
2. [ ] **More sections, and custom sections.** Add **Internships**, **Positions of responsibility**, **Extra-curricular activities**, **Volunteering**, **Publications**, **Hobbies / Interests** and **References**, plus "Add a custom section" (title + entries). Indian campus resumes almost always use several of these. Keep them in the JSON Resume schema where it has a field (`volunteer`, `publications`, `interests`, `references`), and use `meta` for the rest.
3. [ ] **Easier, safer dates.** Work and other dates are free text that must be `YYYY-MM`. "March 2022" and "present" are only flagged later in Check, under "Fix first". Use month + year pickers (or accept "Mar 2022" and convert it), add an "I currently work here" tick box instead of "leave the end date empty", and show date of birth as DD/MM/YYYY (the browser picker showed US `mm/dd/yyyy`).
4. [ ] **Flag mistakes where you type.** `priya.sharma@gmail` (no `.com`) gets no warning in the field, and Personal details still shows its green tick; only Check notices. Show inline hints for email, phone (suggest +91 / country code), dates and URLs, and make the chapter ticks agree with Check.
5. [ ] **Paper size: A4 or US Letter.** All templates are A4 only (`<Page size="A4">` in `layout.tsx`, `profile.tsx`, `banner.tsx`). Add a choice in Design, saved in `meta`, and re-check that the examples still fit on one page on Letter.
6. [ ] **More than one resume.** People tailor a resume per job. Add "Duplicate this resume" and a simple list of versions (in the browser, and as separate files on Drive). Overlaps with Drive follow-up "several resumes".
7. [ ] **A starter cover letter.** The letter body starts empty. Offer a starter letter built from the user's own resume (name, role, top skill, years of experience, plus the company and job typed in "The job"), clearly marked for them to edit. A fresher version and an experienced version.
8. [ ] **Word (.docx) download.** Many Indian recruiters and some portals ask for a Word file. Generate a simple ATS-safe .docx in the browser (e.g. with the `docx` library), matching the single-column templates.
9. [ ] **Undo.** Removing an entry asks first but can't be undone, and "Start my resume" clears the example with no way back except File → Example. Add an "Undo" button on the notice after removals and after clearing.
10. [ ] **Link previews and search.** No Open Graph / Twitter tags, so links shared on WhatsApp or LinkedIn show no image or description. Add `og:title`, `og:description`, `og:image` (a 1200×630 preview), `og:url` set to `https://resume.opsjp.in/`, and a more descriptive `<title>`, e.g. "Free Resume Builder – private, ATS-friendly, no sign-up".
11. [ ] **Offline use and install.** Add a web app manifest and a service worker so the app works offline after the first visit and can be added to a phone's home screen. Make sure updates still show up after a release (prompt to reload).

Smaller points:
- [x] The "used the old jinopl.github.io address" note confused new visitors: removed (2026-12-06).
- [ ] Light grey placeholder text ("Jane Doe", "Bengaluru") can look like real values. Make placeholders lighter, or prefix them with "e.g.".
- [ ] Hindi, other Indian scripts and the ₹ sign don't render in the PDF. Already planned as Phase 3b below.

## Security hardening (from a review on 2026-12-06)

The review found no way for someone else to reach a user's Google Drive. These items protect the site and its accounts further.

Already in place (keep it this way): `drive.file` scope only; the access token kept in memory only and revoked on Disconnect; no client secret in the code; no server or database; no raw-HTML rendering; size-limited and validated imports; only embedded JPEG/PNG photos shown; the fake Drive left out of production builds; `opsjp.in` verified on GitHub; `npm audit` clean.

**Your accounts** (the realistic attack is a takeover of these; only you can do them):
- [ ] Two-factor authentication on **GitHub**, **Cloudflare** and the **Google account** that owns the Cloud project, preferably with a passkey or authenticator app rather than SMS.
- [ ] GitHub rulesets (Settings → Rules → Rulesets): protect `main` (no force-push or deletion) and tags matching `v*` (no update or deletion).
- [ ] Keep access to the repo, the Cloudflare zone and the Google Cloud project to just you.

**Code** (Claude can do these):
- [ ] **Content security policy** via a `<meta http-equiv="Content-Security-Policy">` in `index.html` (GitHub Pages can't send headers). Roughly: `default-src 'self'`; `script-src 'self' https://accounts.google.com/gsi/client` plus a hash for the inline theme script; `connect-src 'self' https://www.googleapis.com https://accounts.google.com`; `frame-src https://accounts.google.com`; `img-src 'self' data: blob:`; `worker-src 'self' blob:`; `object-src 'none'`; `base-uri 'self'`. Test PDF rendering, the preview worker, fonts, photos and Drive sign-in on localhost and `/dev/` before releasing.
- [ ] **Safe link types in PDFs.** `href()` in `src/templates/layout.tsx` (also used by `banner.tsx` and `profile.tsx`) passes any scheme through, so a `javascript:` link from a shared `resume.json` would end up in the PDF. Allow only `https:`, `http:` and `mailto:`, and treat anything else as plain text.
- [ ] **Refuse to run inside a frame** (protects against clickjacking). `frame-ancestors` doesn't work in a `<meta>` CSP, so add a small check that hides the app when `window.top !== window.self`.

**Settings** (only you can change):
- [ ] **A separate OAuth client for local testing.** Create a Web client in a Google Cloud project kept in Testing mode, used only for `http://localhost:5173`, and remove `localhost:5173` from the live client. Then point local dev at it (`VITE_GOOGLE_CLIENT_ID` in `.env.development.local`, or a dev-only value in `src/lib/env.ts`).
- [ ] Remember that `/dev/` shares the live site's address: its code can read the live site's browser storage and uses the same Google client. Only merge reviewed code into `dev`.
- [ ] *Low priority:* pin the GitHub Actions in `.github/workflows/` to exact commit SHAs, with Dependabot to keep them updated.

## Phase 3a: Job description keyword matching (next feature, target `v1.6.0`)

English only for now (no multi-language / Unicode work).

**Why:** many ATS keyword searches are close to an exact match ("JS" often won't match "JavaScript"). So the matcher should reward the posting's exact wording and nudge the user towards it.

Plan:
1. **Job match section**: the user pastes a job description. Save it in the JSON `meta` (e.g. `meta.jobDescription`) so it round-trips.
2. **Keyword extraction in the browser** (no backend):
   - known skills, tools and certifications from a built-in list (SQL, Kubernetes, AWS, Scrum, PMP, Excel…)
   - multi-word phrases ("project management", "stakeholder communication")
   - weight terms higher when they appear in a requirements section or several times
3. **Match score**: % of important keywords found *exactly* in the resume, with three lists:
   - **Found** (green)
   - **Close match: use this wording** (amber, not counted as found; e.g. "JS" vs "JavaScript", "managed projects" vs "project management")
   - **Missing** (red)
4. **Suggestions**: where each missing keyword fits best (Skills, Summary or a bullet), plus nudges to write both forms of an acronym, e.g. "Search Engine Optimization (SEO)".
5. The existing **Resume score** stays separate and unchanged.

Open questions (decide before building):
- Built-in keyword list: general tech/business (software, data, cloud, PM, finance, marketing, sales, HR), or one focused field?
- Placement: inside the **Check** tab under the Resume score, or its own **Match** tab?

## Photo option: shipped in v1.4.0

Built as dedicated photo templates (Profile, Banner) rather than a photo setting on every template. The older prototype (photo on every template) is still in a git stash, `photo feature WIP (from feature/photo)`. It's no longer needed: drop it with `git stash drop` once you're sure.

## Anonymous visit counting (planned)

**Why:** to know how many people use the site, where they come from, and how many actually download a PDF, without breaking the "free, private, nothing leaves your browser" promise.

Choice: **GoatCounter** (free for non-commercial use, open source, no cookies, no personal data, no consent banner). Not Google Analytics: cookies, cross-site tracking and a consent banner. Alternatives if needed: Cloudflare Web Analytics (free, no custom events), Plausible (~$9/month), Umami (self-hosted).

Plan:
1. **User:** create a free GoatCounter account and pick a site code (e.g. `resume-builder`).
2. **Script on the live build only:** not on local (`VITE_APP_VERSION=local`) or the `/dev/` preview (`VITE_CHANNEL=dev`), so testing doesn't count. Respect "Do Not Track".
3. **Optional events** (action name only, never resume content): PDF downloaded (resume / cover letter), JSON saved, template chosen.
4. **Privacy wording:** update the app's privacy text to stay true, e.g. "We count anonymous visits (no cookies, no personal data). Your resume never leaves your browser." Also update the "No tracking" section of `public/privacy.html`.
5. **Test:** nothing is sent from localhost or `/dev/`; after release, live visits show up in the dashboard.

Open questions:
- Dashboard private or public?
- Which events to track (none, downloads only, or all three)?
- No visible visitor counter on the page for now: a small number on a new tool lowers trust.

## Google Drive save: shipped in v1.5.0

**What shipped:**
- A **Google Drive** pill next to File. One click connects, after a dialog that says the feature is optional. Once connected it's a menu: Save to Drive, Open from Drive, Save PDF to Drive, Disconnect. Its icon shows the state: a tick when up to date, an amber dot for unsaved changes, a spinner while busy.
- Browser-only: the Google Identity Services token flow (token in memory only) and the Drive v3 API via `fetch`, with the `drive.file` scope only. Files go into a "Resume Builder" folder ("Resume Builder (dev)" on `/dev/`, "Resume Builder (local)" on localhost).
- `public/privacy.html` for the consent screen, linked from the footer.
- Dev-only fake Drive for testing: `http://localhost:5173/?fakeDrive`, controlled with `window.fakeDrive` in the console.
- Code: `src/drive/` (see the Google Drive section in CLAUDE.md).

**Setup done (2026-12-06):**
- Domain: `resume.opsjp.in` on GitHub Pages, with DNS on Cloudflare (`CNAME resume → jinopl.github.io`, DNS only). Enforce HTTPS is on, and the old `jinopl.github.io/resume-builder/` links redirect. Cloudflare Pages was considered and not used, because the tag-based release flow already works on GitHub Pages.
- Google Cloud: the Drive API is enabled, the consent screen uses the authorized domain `opsjp.in`, and the Web OAuth client allows `https://resume.opsjp.in` and `http://localhost:5173`. It's **published to production**.
- The domain switched before any "we're moving" banner, so saved data on the old address doesn't carry over. The welcome banner told those users to use Open saved file; that note was removed on 2026-12-06.

**Scenarios covered in v1:**
- Connect, save and update one `resume.json`.
- Open on a new device.
- Save a PDF, replacing the previous one.
- Disconnect.
- A conflict between devices asks which version to keep.
- A warning before opening over unsaved work.
- The example resume can't be saved.
- Expired access asks to reconnect.
- A blocked popup, refused access, offline and a full Drive each get a plain message.
- A deleted or binned file is recreated.
- A renamed or moved file still works, because the file ID is stored.
- A broken file is checked before loading.
- Shows which account is connected.
- Separate folders for live, dev and local.
- The token is never stored.

**Follow-ups:**
- [x] **Removed the old-address line** from the welcome banner (2026-12-06), earlier than planned, because it confused new visitors.
- [ ] Optional: **brand verification** in Google Cloud (Verification Center), so the consent screen shows "Resume Builder" instead of only the domain.
- [ ] Test the live site with a Google account that wasn't a test user.
- [ ] *Later:* several resumes per Drive (one per job, or a family sharing an account). v1 keeps a single `resume.json`.
- [ ] *Later:* dated PDF names, to keep each version as a separate file.
- [ ] *Later:* a help note that the app can't see a "Resume Builder" folder the user made themselves, so it creates its own.
- [ ] *Later:* when the JSON format changes, migrate an older `resume.json` from Drive the same way as local files.
- [ ] Open question: automatic Drive saves while access is valid? Access lasts about 1 hour with no silent refresh, so this would need a reconnect prompt. v1 saves only when the user asks.

## Later ideas

- Phase 3b: Unicode / multi-language support (embedded fonts). Not needed for now.
