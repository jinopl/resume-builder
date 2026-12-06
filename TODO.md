# To do

## Phase 3a: Job description keyword matching (target `v1.3.0`)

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

## Photo option (planned for later)

Prototype built and tested locally, then parked. Its code is saved in a git stash: `photo feature WIP (from feature/photo)`. Restore it on a new branch with `git checkout -b feature/photo dev && git stash pop`.

What the prototype did:
- Photo stored in the JSON as a Base64 data URL in `basics.image` (standard JSON Resume field). It's cropped to a square and resized to 400×400 JPEG in the browser (~30–60 KB), and never uploaded. Linked (web URL) photos are kept in the file but not loaded.
- Settings in `meta.photo`: `show` (on/off), `shape` (circle / rounded / square), `size` (small / medium / large).
- Editor: Add photo → crop (zoom + drag) → Use photo; Replace / Remove; note about where photos are expected (EU, Middle East, Asia) vs not (US, UK, Canada, Australia). Check tab shows a tip when it's on.
- PDF: photo right of the header (Classic, Modern, Compact); left with a matching spacer so the text stays centred (Executive). The cover letter shows it too. Extracted text is identical with or without the photo.

Open issues to decide:
- **Large** size pushes the Classic example onto 2 pages (all other combinations fit). Options: accept it, or make the Classic header more compact when a photo is shown.
- Option A (a dedicated "Profile" template designed around the photo) vs Option B (photo setting on every template, what the prototype does), or both.

## Anonymous visit counting (planned)

**Why:** to know how many people use the site, where they come from, and how many actually download a PDF, without breaking the "free, private, nothing leaves your browser" promise.

Choice: **GoatCounter** (free for non-commercial use, open source, no cookies, no personal data, no consent banner). Not Google Analytics: cookies, cross-site tracking and a consent banner. Alternatives if needed: Cloudflare Web Analytics (free, no custom events), Plausible (~$9/month), Umami (self-hosted).

Plan:
1. **User:** create a free GoatCounter account and pick a site code (e.g. `resume-builder`).
2. **Script on the live build only:** not on local (`VITE_APP_VERSION=local`) or the `/dev/` preview (`VITE_CHANNEL=dev`), so testing doesn't count. Respect "Do Not Track".
3. **Optional events** (action name only, never resume content): PDF downloaded (resume / cover letter), JSON saved, template chosen.
4. **Privacy wording:** update the app's privacy text to stay true, e.g. "We count anonymous visits (no cookies, no personal data). Your resume never leaves your browser."
5. **Test:** nothing is sent from localhost or `/dev/`; after release, live visits show up in the dashboard.

Open questions:
- Dashboard private or public?
- Which events to track (none, downloads only, or all three)?
- No visible visitor counter on the page for now: a small number on a new tool lowers trust.

## Google Drive save (built on `dev`, target `v1.5.0`)

**Why:** let users keep their resume in their own Google Drive (backup, open on another device) and save PDFs there, still with no backend. The browser talks straight to the user's Drive; nothing goes to us.

Approach:
- **"Connect Google Drive"**, not a Google sign-in or account. Google Identity Services token flow + plain `fetch` to the Drive v3 API. Load Google's script only when the user clicks Connect.
- **Scope `drive.file` only**: the app sees only files it created, never the rest of the Drive. Google treats it as non-sensitive (no security review).
- Create a visible **"Resume Builder"** folder holding `resume.json` (JSON Resume, same as Save file) and `<Name> - Resume.pdf` / `<Name> - Cover letter.pdf`. Saving again updates the same file (Drive keeps version history).
- The dev preview uses a separate folder, **"Resume Builder (dev)"**, because live and dev share one origin (`resume.opsjp.in`).
- Show the connected email via a Drive `about` call (no extra scope).

Plan:
1. `src/lib/drive.ts`: connect, find or create the folder, upload, update, list, download.
2. Buttons: **Save to Drive**, **Open from Drive**, **Save PDF to Drive** (next to Download PDF). PDF export returns a blob as well as downloading.
3. Drive status next to the save status.
4. Conflict prompt: "Drive has a newer version: use it or keep this one?" Never overwrite silently.
5. Privacy wording: "Saved on this device, plus your Google Drive if you connect it."
6. `privacy.html` page (needed for the OAuth consent screen).

**Domain and hosting (decided 2026-12-06):** move the app to **`https://resume.opsjp.in`**, still hosted on **GitHub Pages**, with DNS on **Cloudflare**.
- **Why:** Google needs the consent screen's home page and privacy policy on an authorized domain you own and have verified. A `github.io` address is likely refused ("Domain not found" in a 2026 forum report), which would block publishing to production.
- **Why GitHub Pages over Cloudflare Pages:** the tag-based release and rollback flow already works. Cloudflare's automatic deploys work per branch, not per tag, so switching would mean rewriting the deploy workflow. Revisit later if we want header rules or branch preview addresses.
- **User setup:**
  1. Cloudflare DNS: `CNAME` `resume` → `jinopl.github.io`, **DNS only (grey cloud)**, not proxied. The proxy breaks GitHub's certificate and can cause redirect loops.
  2. GitHub `resume-builder` repo → Settings → Pages → Custom domain `resume.opsjp.in`, then **Enforce HTTPS** once the certificate is ready. No `CNAME` file or workflow change is needed (the site deploys through Actions; `base: './'` works anywhere). Optional: verify `opsjp.in` in the GitHub account's Pages settings.
  3. The `jinopl.github.io` **user site keeps no custom domain**, as before.
  4. Google Search Console: verify `opsjp.in` as a **Domain** property (a `TXT` record in Cloudflare).
- **After the switch:** GitHub redirects `jinopl.github.io/resume-builder/` (and `/dev/`) to `resume.opsjp.in` (and `/dev/`). Old links keep working, but **saved data does not move**, because the browser keeps it per address.
  - **Done 2026-12-06:** the domain was switched before any moving banner, so the banner step was skipped. The welcome banner now says: "Used Resume Builder at its old address (jinopl.github.io)? … use Open saved file". Remove that line after a few months.
  - Update CLAUDE.md (URLs, post-push checks) and the README.

**Google Cloud setup** (user; Claude can't create accounts or projects):
- Google Cloud project → enable the Drive API → OAuth consent screen / branding: authorized domain `opsjp.in`, home page `https://resume.opsjp.in/`, privacy policy `https://resume.opsjp.in/privacy.html`.
- **Web** OAuth client ID with authorized origins `https://resume.opsjp.in` and `http://localhost:5173`. The client ID is public and safe to put in the code.
- Build and test in **Testing** mode (listed test users only, access expires after 7 days), then publish to **In production**.

Scenarios to handle (**v1** = in the first release):
- Everyday use
  1. **v1** First connect: create the "Resume Builder" folder and save `resume.json`.
  2. **v1** Save again: update the same file, not a duplicate (Drive keeps versions).
  3. **v1** New device: connect, then Open from Drive loads the resume.
  4. **v1** Save PDF to the folder, replacing the previous one. *Later:* dated names to keep each version.
  5. **v1** Disconnect: the local copy stays and Drive files aren't touched.
- Copies out of step
  6. **v1** Edited on two devices: if Drive changed since this browser last loaded it, ask "use Drive's version or keep this one?" Never overwrite silently.
  7. **v1** Opening from Drive over unsaved local work: warn first.
  8. **v1** Example resume loaded: don't let the sample be saved over the user's real file.
  9. *Later:* several resumes (one per job, or a family sharing an account). v1 keeps one `resume.json`.
- Access and errors
  10. **v1** Access expired (~1 hour): the next save asks to reconnect without losing changes.
  11. **v1** Popup blocked: explain how to allow it.
  12. **v1** User says no on Google's permission screen: the app keeps working as before.
  13. **v1** Offline or network error: a clear message, and the local copy is kept.
  14. Drive full: show Google's storage error in plain words.
  15. Access removed in the Google account settings: ask to connect again.
- Files changed outside the app
  16. **v1** Folder or file deleted or binned: recreate it on the next save.
  17. **v1** File renamed or moved: still works, because we store the Drive file ID, not the name.
  18. File edited by hand or replaced: check it on open and show an error, not broken data.
  19. The user's own folder with the same name: the app can't see it (`drive.file`), so it makes its own. Mention this in the help text.
- Accounts and privacy
  20. **v1** Several Google accounts: show which one is connected ("Saving to …").
  21. Shared computer: nothing granting Drive access is left after disconnecting.
  22. **v1** Live vs dev: separate folders.
  23. **v1** Privacy wording stays true.
- Version changes
  24. Old `resume.json` on Drive after a future JSON format change: migrate it the same way as local files.

Open questions:
- Explicit saves only (recommended for v1), or automatic Drive saves while the access is valid? Browser-only access lasts about 1 hour with no silent refresh, so automatic saves need a reconnect prompt.

## Later ideas

- Phase 3b: Unicode / multi-language support (embedded fonts). Not needed for now.
