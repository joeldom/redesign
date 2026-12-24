# Contact page — research, decisions & work log

**Project:** `/redesign/contact`  
**Status:** V2 and V3 prototypes created; delivery and visual QA remain open.  
**Last updated:** 2026-12-24

## Page map

- [Current contact page](https://joeldom.github.io/redesign/contact/) — V2 primary page.
- [V1 legacy snapshot](https://joeldom.github.io/redesign/contact/v1/) — exact copy of the page that preceded this work.
- [V2 explicit preview](https://joeldom.github.io/redesign/contact/v2/) — same V2 implementation at a versioned URL.
- [V3 prototype](https://joeldom.github.io/redesign/contact/v3/) — contact + expandable issue/report flow.
- [Sandbox](https://joeldom.github.io/redesign/sandbox/) — temporary V2/V3 entries.
- [Issue tracker page (expected)](https://joeldom.github.io/redesign/sandbox/issues/) — link target requested for V2/V3; the current `joeldom/redesign` default-branch tree did not contain a `sandbox/issues` directory or issue-page source when audited. Confirm its live source/route before wiring tracker metadata or adding audit notes there.

## Executive findings

The existing page has a clear two-column intent: conversational contact details on the left and a short message form on the right. Its form styling is one of the stronger parts of the page and should be retained as a recognizable design language rather than replaced with generic Bootstrap controls.

The existing implementation has several maintenance and trust issues:

1. Social preview metadata is placeholder text (`My Title`, a descriptive placeholder for the image, and a generic description), so social cards are not production-ready.
2. The page imports several overlapping generations of CSS and icon/font libraries. The contact page loads Coma, Tao, Lib, Sandbox, Packet, Prompt, Style Guide theme and enlarge styles, plus two Font Awesome versions, Devicon, Material Icons and duplicate Inter font declarations.
3. The original contact form posts to FormSubmit. It is a third-party delivery dependency and its redirect/confirmation, spam handling, privacy behavior and long-term reliability have not been verified in this audit.
4. Contact methods are rendered as plain letter-prefixed text rather than semantic, clickable links. Phone and email are not tap-to-call / tap-to-email; profile links are elsewhere in the footer.
5. The original form uses a single-line input for the message, does not give the message field a required constraint, and has no topic/context field.
6. The original page contains duplicated navbar markup and several legacy scripts, including old WordPress-hosted jQuery assets.
7. The current GitHub default-branch tree does not expose the expected `sandbox/issues` page or source. The requested issue-page reconciliation cannot be completed safely until that source is identified. A repository-wide search also found no `issues.css`; V2/V3 include a commented placeholder stylesheet reference so it can be enabled once the actual stylesheet is located.

## Existing page audit

### Structure and content

- Existing title: `CONTACT 💿 me`.
- Intro: “Introduce yourself and the project you have in mind…”
- Main layout: Bootstrap-style 6/6 columns inside a palette/inverse section.
- Contact information: telephone, email, GitHub username, Instagram handle and X/Twitter handle, represented by the letters T / M / G / I / X.
- CTA: “Hire me”.
- Form: name, email, message, Send.
- Footer: chip logo, theme switch, back-to-top, site links, Instagram, X/Twitter, LinkedIn and GitHub.
- The telephone and email details are present as text but need real `tel:` and `mailto:` anchors.
- The “Hire me” span is styled like a control but is not an actionable link or button. Decide whether it should link to the resume or become a clear hiring/contact topic.

### Stylesheets and style references

The original contact page references:

| Stylesheet | Role / observation |
|---|---|
| `greybox/css/coma.css` | Large legacy base / Coma design system; contains the animated field primitives and Bootstrap-era styles. |
| `css/tao.css` | Page-level theme and palette overrides, including dark olive / blue treatment. |
| `css/lib.css` | Shared tokens and small utility layer. |
| `css/sandbox.css` | Sandbox/global layout, social styles, typography and shared variables. |
| `css/packet.css` | Additional overrides and animation rules; inspect for selectors that collide with buttons and text. |
| `css/prompt.css` | Prompt UI styles; not obviously required for the contact page. |
| `style-guide/css/theme.css` | Shared brand palette and light/dark behavior. |
| `style-guide/css/enlarge.css` | Image enlargement behavior; not obviously needed for this page. |

The page also loads Font Awesome 4.5 and Font Awesome 6 beta simultaneously, Devicon, Material Icons, Inter twice, and older Modernizr/jQuery scripts. V2 reduces this to one icon font and the styles actually needed for the page layout, but still references shared global styles to preserve visual continuity.

### Field system

The legacy markup uses `.field`, `.field__input`, `.field__label-wrap`, and `.field__label`, with `.field_type1`, `.field_type2`, and `.field_type3` variants. Their source is `greybox/sass/_coma__form.scss` (not the Bootstrap `.form-control` rules in `_form.scss`).

The field system uses CSS custom properties for padding, border widths, border colors, background, placeholder color and animation duration. Labels animate on focus; placeholder text becomes visible on focus. Type 1 uses a full border, type 2 animates a bottom border, and type 3 animates two halves of the bottom border toward the center.

**What works:** minimal visual footprint, a recognizable interaction, consistent underline/border motion, configurable variants.

**What needs care:** labels that visually move away can be easy to miss; placeholder-only context disappears; the original message is a single-line input; native select controls need their own focus treatment; the original form's CSS custom properties need confirmed defaults and dark/light contrast. V2 uses persistent visible labels and explicit focus states while keeping the minimal border treatment. It is a deliberate usability-first refinement, not a wholesale rejection of the original field system.

### Tokens and color

The shared theme defines `--brand-blue: #1A3ACC`, `--dark-blue: #001C9B`, `--cool-blue: #E0E9FE`, `--magenta: #AB1ACC`, `--fuchsia: #84017E`, `--orange: #FF6F3F`, `--dark-olive: #1A1E1C`, `--black: #0A0C0E`, `--white: #FFFFFF`, `--light-grey: #CFCFCF` and supporting neutrals. V2 uses these tokens for the accent and neutral line treatment rather than inventing a new palette. The original theme switch is retained in V2/V3 using the shared light/dark classes and theme tokens.

## V2 design decisions

- Keep the page concise and two-column on desktop; stack the contact methods and form on mobile.
- Keep a clear intro and an easy-to-scan list of direct contact channels.
- Convert phone and email into semantic `tel:` and `mailto:` links.
- Use platform icons as decorative companions to visible text labels. The text remains the accessible name and is important for search engines; icon-only links are avoided.
- Use verified existing public profile destinations only: GitHub, LinkedIn, Instagram and X/Twitter.
- Add descriptive title, meta description, canonical URL, Open Graph fields, Twitter large-card metadata and Person JSON-LD with known public profile links.
- Use the existing chip logo at `https://joeldom.github.io/asset/chip-logo.png` for the social image. Check its actual rendered crop and dimensions in social debuggers; the current asset is a logo rather than a purpose-built 1200×630 composition.
- Form fields: Name, Email, Topic, Message. Name/email/message are required; topic is optional and uses a short set of useful categories.
- Keep labels visible at all times, autocomplete attributes, native input types, clear focus outlines, and a larger resizable textarea.
- Add a direct link to the issue tracker, but verify the actual tracker route because its source was not present in the repository tree at audit time.
- Preserve a versioned V2 URL while making `/contact/` the primary V2 experience.

### Form delivery caveat

V2 keeps the existing FormSubmit endpoint to avoid silently replacing the current delivery route with a dead or unconfigured form. This is a temporary dependency, not an endorsement of the architecture. It has not been end-to-end tested from this work session. The page explicitly discloses the dependency.

Preferred direction remains a small first-party PHP endpoint on the existing Bluehost shared hosting, without a database. Before migration, confirm SMTP/mail delivery, spam controls, rate limiting, validation, error/success states, and whether the user wants an owned thank-you state instead of a third-party redirect. Do not call the form “working” until a real submission has been tested and received.

## V3 exploration

V3 keeps the compact contact form at the top and places the deeper report form below it inside a native `details/summary` disclosure. This is intentionally progressive enhancement: the summary is keyboard-operable, the section is collapsed by default, and the simple contact route remains visually primary.

The expanded report form currently sketches:
- reporter name and reply email;
- report type;
- affected page URL;
- short summary;
- description;
- steps to reproduce;
- expected and actual result;
- device / browser / operating system;
- preferred contact platform / username.

A second disclosure groups the existing public follow/follow-me destinations. This is not platform OAuth or identity verification. It is a simple directory of links. Do not collect passwords or request users to sign in through this form.

### Later V3 / V4 questions

- Should issue reports create GitHub issues directly, email a structured report, or offer both?
- Should the report form be embedded into the existing `/sandbox/issues` workflow rather than duplicated?
- Should the detailed section open automatically when a “Report an issue” link is selected?
- Which identity providers are actually useful for contact or follow-up? Existing known profiles are GitHub, LinkedIn, Instagram and X/Twitter. Discord, Google, Apple, Microsoft, Twitch, Spotify, WhatsApp and Facebook have been discussed in broader site work, but should not be exposed as login/sign-in choices until account URLs, consent model and integration requirements are confirmed.
- Is platform identity meant to be optional context (“reach me on Discord”) or actual authentication? These are different features with very different privacy and implementation costs.
- Should the report form support attachments/screenshots? If so, the PHP endpoint and storage policy must be designed first.
- Should contact and issue reports share one backend and notification pipeline, or have separate routing and spam thresholds?

## Issue / concern register

| ID | Area | Finding / concern | Status |
|---|---|---|---|
| C-01 | Legacy snapshot | Preserve the pre-work contact page byte-for-byte under `v1/`. | Done |
| C-02 | Social metadata | Legacy Open Graph values are placeholders. | Addressed in V2/V3; validate preview |
| C-03 | Styles | Many overlapping CSS and icon dependencies are loaded. | V2 narrowed; full cascade audit pending |
| C-04 | Form UX | Message is a single-line input; labels and required behavior need improvement. | Addressed in V2 |
| C-05 | Form backend | FormSubmit is third-party and has not been tested end-to-end. | Open |
| C-06 | First-party delivery | Bluehost PHP endpoint is the preferred owned solution; no DB planned. | Open / design required |
| C-07 | Contact methods | Convert text-only details into semantic actionable links. | Addressed in V2 |
| C-08 | Social icon SEO/accessibility | Icons must supplement, not replace, visible labels and link names. | Addressed in V2 |
| C-09 | Issue tracker | Requested `/sandbox/issues/` path was not present in the current main-branch repository tree. | Needs source/route verification |
| C-10 | V3 issue reporting | Detailed report should not compete with the short contact form. | Prototype in V3 |
| C-11 | Platform identity | Follow links vs OAuth/login are distinct requirements. | Needs product decision |
| C-12 | Social image | Chip logo is used as requested; aspect ratio/crop may be suboptimal for large social cards. | Preview QA pending |
| C-13 | Accessibility | Verify contrast in both themes, keyboard focus, labels, errors, reduced motion and mobile target sizes. | QA pending |
| C-14 | CSS reconciliation | V2 still inherits shared site styles; compare computed styles against Index / Issues / Wrapped during consolidation. | Open |

## Design-audit / consolidation notes

This page is a useful test case for the planned Index + Issues + Wrapped reconciliation because it loads shared Coma styles, page-level Tao/Sandbox/Packet overrides, and Style Guide theme tokens together. The current page also includes `#sandbox` and `.parallax.dark-mode`, so broad selectors intended for the sandbox may affect contact-specific elements.

When the issue page source becomes available, record:
- which shared styles are required by Contact vs inherited accidentally;
- selectors in `sandbox.css`, `packet.css`, `tao.css` and Coma that alter form controls, links, headings, buttons or layout;
- whether issue-page styles should be linked directly or whether only a small shared token/component layer should be reused;
- computed-style differences between Contact, Index, Issues and Wrapped;
- duplicated tokens and conflicting dark/light-mode rules.

Avoid adding a second copy of global styles just to fix one component. Prefer scoped contact selectors or a shared component rule once the consolidation decision is made.

## Feature checklist

- [x] Copy the existing page to V1.
- [x] Build a V2 primary contact experience.
- [x] Add a versioned V2 URL.
- [x] Add V2 social metadata and chip-logo image reference.
- [x] Make phone/email/profile methods clickable and descriptive.
- [x] Add topic selection and a multiline message field.
- [x] Add a link to the issue tracker (route still needs verification).
- [x] Create a V3 exploratory version.
- [x] Add collapsible detailed issue/report section below contact.
- [x] Add a separate collapsible follow/profile section.
- [ ] Test form delivery end-to-end.
- [ ] Replace FormSubmit with first-party PHP delivery.
- [ ] Confirm issue tracker source and reconcile this audit into its issue list.
- [ ] Test social preview in Discord, LinkedIn, X and Facebook debuggers.
- [ ] Verify responsive layout, contrast, keyboard operation and screen-reader output.
- [ ] Compare computed styles with Index / Issues / Wrapped during consolidation.

## Changelog

### 2026-12-24
- Audited the current contact HTML, stylesheet references, form field Sass, shared theme tokens, footer links and sandbox temporary-project list.
- Preserved the original contact page as V1.
- Created V2 as the primary contact page and added an explicit V2 route.
- Added semantic phone/email/social links, topic selection, multiline message, persistent labels, responsive layout and social metadata using the chip logo.
- Kept the existing FormSubmit delivery endpoint temporarily and documented that it remains unverified.
- Created V3 with a collapsed detailed issue/report form and a separate follow/profile disclosure.
- Added a light/dark theme toggle to V2/V3 using the existing theme classes.\n- Added V2 and V3 to the Sandbox temporary list.
- Recorded the missing `sandbox/issues` source/route as a reconciliation blocker rather than modifying an unverified location.
