# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Job seekers writing English-language resumes, **mainly in India**: both freshers (students and recent graduates with little or no work history, who lead with education and projects) and experienced professionals. They usually arrive with a specific application in mind, want a clean, recruiter- and ATS-friendly PDF quickly, and come back later to update it for the next application. Many will use a phone as well as a laptop.

## Product Purpose

A free, private, browser-only resume and cover letter builder. Users pick a template, fill in their details, check the result, and download a PDF. They save a JSON file to re-open and edit later, and can switch templates at any time without retyping. Success means a user gets a resume they are confident sending, without paying, signing up, or handing their personal data to anyone.

## Positioning

Free with no catch: no account, no paywall, no premium templates, no ads, and no server ever sees the user's data. Everything runs in the browser, and the user's data is a portable, standard JSON Resume file they own and can take to other tools.

## Operating Context

- Live site on GitHub Pages: https://jinopl.github.io/resume-builder/ (dev preview at `/dev/`).
- Workflow: Edit (form) → Design (template, colour, font, section order/visibility) → Check (Resume score / cover letter score) → Download PDF. Live A4 preview beside the editor on desktop; a Preview tab on narrow screens.
- Documents: a resume and a matching cover letter, sharing personal details and design settings.
- Data lives in localStorage autosave (user can switch it off or clear it) and in the JSON file the user downloads and re-uploads.

## Capabilities and Constraints

- Four PDF templates (Classic, Modern, Compact, Executive), 7 accent colours, sans or serif font, A4 only.
- PDFs are generated in the browser (`@react-pdf/renderer`); the preview is that same PDF rendered with pdf.js.
- PDF templates currently follow strict ATS rules (single column, real text, standard headings, PDF standard fonts, no letter-spacing; see CLAUDE.md). These are current project rules; the owner did not list them among the permanent promises.
- Built-in, rule-based checker gives a Resume score and Cover letter score.
- Light, dark and auto theme for the app (the PDF "paper" is always white).
- English only for now; multi-language / Unicode is deliberately out of scope.
- No backend of any kind: static site, no analytics or data collection described anywhere.
- Undecided / planned (see TODO.md): job-description keyword matching (Phase 3a), optional photo on templates.

## Brand Commitments

- Name: "Resume Builder", with the navy "R" monogram logo.
- The app's current visual style is **not** a commitment and may be redesigned later. (An earlier redesign mockup was rejected; any redesign needs the owner's approval of the direction.)
- The PDF templates' look is separate from the app's look; the owner is happy with the templates as they are.

## Evidence on Hand

- Example resume and cover letter: a fictional person ("Alex Morgan", US-based) in `src/data/sample.ts`, used for first visits and template thumbnails.
- No user testimonials, usage numbers, press or reviews exist. Do not invent any.

## Product Principles

1. **Free means free.** Never add a paywall, premium tier, ads or upsell.
2. **The user's data never leaves their browser.** No accounts, no servers, no uploads; external requests that would reveal user data are off-limits.
3. **The user owns a portable file.** Keep data in standard JSON Resume (app settings in `meta`), with old files still opening in new versions.
4. **Get a sendable resume fast.** Freshers and experienced users alike should reach a confident, correct PDF with minimal effort, and guidance (checks, hints) should help rather than nag.

## Accessibility & Inclusion

WCAG 2.2 AA: full keyboard use, screen-reader labels, visible focus, and sufficient contrast in both light and dark themes. Layout must work on phone-width screens.
