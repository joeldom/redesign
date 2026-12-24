# Contact — research, architecture & work log

**Live route:** [Contact](https://joeldom.github.io/redesign/contact/)  
**Source branch:** `gh-pages` (GitHub Pages deployment branch)  
**Current stage:** V1 restored at the base route; V2 visual/markup experiment; V3 contact/report concept; PHP backend draft catalogued, not deployed.  
**Last updated:** 2026-12-24

## Page map

- [Contact — V1 baseline](https://joeldom.github.io/redesign/contact/)
- [V2 versioned experiment](https://joeldom.github.io/redesign/contact/v2/)
- [V3 expanded report concept](https://joeldom.github.io/redesign/contact/v3/)
- [Contact PHP working draft](./contact.php) — source only; GitHub Pages does not execute PHP.
- [Issues & Work](https://joeldom.github.io/redesign/sandbox/issues/)
- [Issues implementation notes](https://github.com/joeldom/redesign/blob/gh-pages/sandbox/issues/README.md)
- [Issues page CSS](https://github.com/joeldom/redesign/blob/gh-pages/sandbox/issues/issues.css)
- [Sandbox index](https://joeldom.github.io/redesign/sandbox/)

## Scope of this phase

This pass is an inventory and architecture exercise, not a reimplementation of the Coma field system or a final backend deployment.

1. Catalogue the existing page, stylesheet stack, field references, form implementation and contact methods.
2. Keep the original V1 page at `/contact/`; it is the stable visual and functional reference.
3. Explore V2 fields and contact presentation without committing to a final visual system.
4. Sketch V3 progressive disclosure for detailed issue reports and platform/contact preferences.
5. Bring the existing Bluehost PHP plan into the Contact directory as a working source draft.
6. Cross-reference the Issues implementation notes and preserve the existing architectural decisions.

Do not treat the V2/V3 forms as live submission routes yet. Their buttons are intentionally disabled while the PHP integration is prepared.

## Findings — existing V1

The original V1 page is restored at `/contact/`. The temporary `/contact/v1/` directory has been removed so the original relative stylesheet and asset paths resolve as they did before the experiment. Its relevant characteristics:

- Existing two-column contact and form layout.
- Contact methods represented with letter-like markers / text rather than a consistent semantic icon-and-link list.
- Name, email and message form fields.
- Legacy FormSubmit integration to `formsubmit.co`.
- Placeholder Open Graph title, image and description.
- A broad collection of shared CSS, legacy assets and scripts.

### FormSubmit history and why it is not the target

The old page contains a FormSubmit action. That service is a hosted third-party form relay. The concern recorded in the Issues work is that hosted form flows can introduce an external confirmation/redirect experience and take the visitor out of the site's branded interface.

**Do not restore FormSubmit.** V2/V3 now leave form delivery disconnected and show the direct email method as the current working contact path. The intended replacement is the Bluehost PHP flow already documented in the Issues project.

The base route is intentionally kept as the original V1 reference, including its legacy form behavior. V2 is the isolated markup experiment; do not promote it to the base route until the visual comparison and form integration are explicitly approved.

## Existing style and dependency inventory

### Stylesheet stack

The live Issues page at `/sandbox/issues/` links these styles in order:

1. `../index/v3/index.css`
2. `../../greybox/css/coma.css`
3. `../../css/tao.css`
4. `../../css/lib.css`
5. `../../css/sandbox.css`
6. `../../css/packet.css`
7. `../../css/prompt.css`
8. `../../../../style-guide/css/theme.css`
9. `issues.css`

Contact V2 now reuses the original V1 stylesheet stack (Coma, Tao, Lib, Sandbox, Packet, Prompt and Style Guide) and the original parallax/gradient page shell. The Issues stylesheet is commented out in V2, and the separate Contact stylesheet is not loaded. This isolates the markup experiment from the Issues cascade and lets the existing V1 styles show what they already support.

### Issues CSS is a real, page-specific file

The stylesheet is at `/redesign/sandbox/issues/issues.css` on the `gh-pages` branch. It is not missing.

Important observations from its source:

- Its header says the base palette, typography and shared site styles come from Index V3 and Tao.
- It begins with broad heading selectors (`h1`–`h6` and `.h1`–`.h6`) and a broad `label` rule before the `#issues` page scope.
- Most subsequent layout and component rules are scoped to `#issues` or issue-specific classes.
- The first broad selectors can affect other pages if this stylesheet is loaded globally. It is therefore commented out in Contact V2 rather than loaded as a cascade test.

Do not automatically promote all of `issues.css` into a shared stylesheet. During the Index + Issues + Wrapped consolidation, separate genuinely shared tokens/components from Issues-only resets and components. Contact's inclusion is a test hook, not a decision that every page should load the full Issues stylesheet permanently.

### Coma form SCSS / field inventory

The legacy form-field source is `greybox/sass/_coma__form.scss`. It contains the older `.field`, `.field__input`, `.field__label-wrap` and `.field__label` system, including variants such as `.field_type1`, `.field_type2` and `.field_type3`.

The SCSS is useful as a source reference even though it belongs to an older Sass compilation workflow. If a future task needs a particular rule, read the SCSS directly and translate only the needed rules into ordinary CSS. We do not need to revive the old Sass build pipeline just to inspect or adapt a small component.

**Important scope boundary:** those underlying field styles are being catalogued, not redesigned or tested in this pass. V2's fields are a separate prototype and should not be treated as a replacement for the Coma field component system yet.

### Other legacy dependencies

The original Contact page has accumulated multiple icon/font packages, older scripts and shared stylesheet generations. V2 narrows its own page dependencies but still deliberately references shared site styles for visual continuity. The cascade audit should decide what can be removed later; do not perform broad dependency cleanup as part of this inventory.

## V2 — field and contact UX exploration

V2 tests a short contact form alongside a scannable contact-method list.

Fields:
- Name — required; browser name autocomplete.
- Email — required; email input and autocomplete.
- Topic — optional select with a short list of common reasons for contact.
- Message — required multiline textarea.

The direction is to keep visible labels, use correct input types, provide keyboard focus, retain text alongside icons, and avoid icon-only contact links. Telephone and email are real `tel:` and `mailto:` links. Social links have descriptive text and destinations.

The V2 form delivery button is disabled intentionally. This page must not send to FormSubmit or pretend that the PHP endpoint is already deployed.

### Contact methods and SEO

Use semantic anchors:
- Telephone: `tel:+14123451821`
- Email: `mailto:me@joeldombek.com`
- GitHub, LinkedIn, Instagram and X: public profile URLs.

Icons are decorative companions. The visible platform name / contact value remains in the link so the link is understandable to assistive technology, indexable as text, and still clear if the icon font fails.

V2 includes title, description, canonical URL, Open Graph and Twitter card metadata, and Person JSON-LD. The chip logo is the requested preview image. Its suitability as a large social card still needs validation; a square logo may be cropped or rendered small in a 1.91:1 preview.

## V3 — progressive disclosure concept

V3 keeps the general contact form first and places the more detailed report form beneath it in a native collapsed `details/summary` section. A separate disclosure groups public follow/profile links.

The report fields currently sketch:
- reporter name and optional reply email;
- report type;
- page URL;
- short summary and description;
- steps to reproduce;
- expected and actual result;
- device / browser / OS;
- preferred contact platform / username.

This is an exploration of how to keep the primary contact path light while allowing detailed reports when needed. It is not a replacement for the existing Issues page or its intake plan.

Platform preference must not be confused with authentication. A visitor entering a Discord username or GitHub profile is not signing in or proving ownership. OAuth/provider verification is a separate future feature and is not needed for first-release contact delivery.

## Backend architecture — align with Issues

The canonical implementation notes already live in [`sandbox/issues/README.md`](https://github.com/joeldom/redesign/blob/gh-pages/sandbox/issues/README.md), especially:

- Section 1 — intended shape and request flow.
- Section 11 — Bluehost PHP as the selected v1 backend.
- Section 12 — Bluehost setup, security requirements, PHPMailer SMTP proof of concept and frontend contract.

### Selected direction

**GitHub Pages frontend → Bluehost PHP endpoint → authenticated SMTP via PHPMailer → fixed private inbox → branded JSON response.**

The visitor stays on the Contact page. The browser uses `fetch()`; PHP validates and sends; the page shows its own success/error state. No hosted form service, external redirect, database or public message archive.

The Issues README contains a detailed PHP endpoint example. A working copy for Contact is now stored at `contact.php` so the Contact workstream has a local source file to inspect and evolve without having to extract code from a long Issues README.

### Contact PHP draft

File: [`contact.php`](./contact.php)

This is a **repository working draft**, not a live endpoint. GitHub Pages is static hosting and will not execute PHP. The file is kept here for review and version control; a reviewed copy will eventually be deployed to the Bluehost-hosted API subdomain, likely under an `/api/` path.

The draft:
- accepts a short-lived signed token challenge via GET;
- accepts JSON POST requests only;
- checks the exact allowed browser Origin;
- validates name, email, topic and message;
- validates and normalizes the originating page path;
- includes a honeypot and elapsed-time check;
- uses file-based rate-limit metadata outside the webroot;
- sends through PHPMailer and authenticated SMTP;
- fixes the recipient and sender in private configuration;
- uses the visitor's email as Reply-To;
- returns JSON for the frontend's in-page success/error UI;
- stores no message body and requires no database.

### Security and deployment cautions

The PHP file intentionally references a private config file outside the webroot. No credentials, SMTP password, HMAC secret, recipient configuration or PHPMailer vendor files belong in this repository or frontend JavaScript.

Before deployment, confirm:
- Bluehost document root and PHP 8.x runtime;
- whether the target domain is cPanel email, Professional Email/Titan or another mail product;
- actual SMTP hostname, port, encryption and mailbox credentials;
- PHPMailer installation path outside the webroot;
- the API subdomain and DNS routing, since GitHub Pages may own the apex domain;
- exact CORS origin and preflight behavior;
- request-size limits, token expiry and replay handling;
- rate-limit policy and file permissions;
- success/error behavior, retry behavior and accessibility.

The current prototype has a stateless signed token and a hard minimum elapsed-time check. Those are review points, not final security decisions. Timing must not become a human-verification requirement that excludes keyboard, touch, autofill or assistive-technology users. Rate limiting and token replay handling need a production review.

### Contact vs Issue endpoint architecture — decision still needs reconciliation

The Issues README contains two related but not fully harmonized descriptions:

- Earlier sections describe distinct public entry points for general contact and issue reports, with shared validation/delivery infrastructure.
- Section 12's more developed `api/contact.php` proof of concept accepts a `submissionType` of contact or issue.

The Contact working draft in this directory is contact-specific. The issue form should retain issue-specific fields and human triage; it must never write directly to the approved `issues.json` register.

A clean eventual arrangement may be:
- Contact frontend → contact endpoint.
- Issues frontend → issue endpoint.
- Shared private PHP helper/config/validation/mail delivery code.

Whether the public endpoint names remain separate or converge on one typed endpoint is an architecture decision to resolve with the Issues implementation before wiring either form. Do not duplicate two independent security implementations.

## Existing Issues register cross-reference

The Issues `issues.json` already covers:
- `contact` — Contact page functionality (priority 2).
- `shared-form-backend` — reusable backend foundation for Contact and Issue forms.

The Issues README already records Bluehost PHP, PHPMailer, private configuration, no database, source-page capture, bot controls, private triage and in-page JSON responses. The new Contact findings supplement those records rather than introducing a parallel competing backend plan.

## Questions / decisions still open

1. Should the public PHP routes be separate (`send-contact-message.php` and `submit-issue-report.php`) or a single typed `contact.php` endpoint with distinct validation branches?
2. Should Contact use only name/email/topic/message, or should the optional reply channel / profile selector also appear here?
3. Which contact platforms should be shown as destinations versus verified sign-in options? Keep these concepts separate.
4. Should V3's report form link into or embed the existing Issues intake form rather than duplicating its fields?
5. Should issue submissions include optional screenshots/attachments? If yes, define upload size, file type, storage and retention before implementation.
6. Should a successful contact message show a simple inline confirmation or a richer branded confirmation state?
7. Does the chip logo work at social-card size, or should a dedicated social image be composed from the same mark?

## Issue register / concerns

| ID | Area | Finding | Status |
|---|---|---|---|
| C-01 | V1 | Preserve existing Contact page unchanged. | Done |
| C-02 | Legacy backend | FormSubmit is the old third-party route and is not the target. | Documented; removed from V2/V3 |
| C-03 | Social metadata | Legacy Open Graph metadata was placeholder content. | Updated in V2/V3; preview QA open |
| C-04 | Styles | Shared styles and old assets have accumulated. | Catalogued; cleanup deferred |
| C-05 | Fields | Coma SCSS is legacy source; not the current styling target. | Catalogued |
| C-06 | Issues CSS | Actual stylesheet exists at `sandbox/issues/issues.css`. | Linked as temporary cascade test |
| C-07 | PHP backend | Bluehost PHP + PHPMailer SMTP is the selected architecture. | Draft copied to Contact; not deployed |
| C-08 | Hosting | GitHub Pages cannot execute PHP; deploy endpoint on Bluehost. | Open |
| C-09 | Secrets | SMTP/HMAC/private config must remain outside webroot and repository. | Documented |
| C-10 | No DB | No message storage/database for v1; private rate-limit metadata only. | Architecture decision |
| C-11 | UX | Keep visitor on page with JSON success/error; no third-party redirect. | Planned |
| C-12 | Contact methods | Use semantic telephone/email/profile anchors with visible labels. | V2 prototype |
| C-13 | V3 reporting | Detailed report should not dominate the simple contact route. | Prototype |
| C-14 | Identity | Profile preference is not authentication or OAuth. | Open product distinction |
| C-15 | Issues reconciliation | Contact and shared backend items already exist in Issues register. | Cross-referenced |
| C-16 | QA | Browser rendering, theme contrast, social preview, form/backend tests. | Open |

## Feature checklist

- [x] Archive V1.
- [x] Create V2 primary page and versioned route.
- [x] Create V3 report/disclosure concept.
- [x] Add Contact V2/V3 to Sandbox temporary list.
- [x] Catalog existing contact fields and Coma SCSS reference.
- [x] Identify and link the actual Issues stylesheet for cascade testing.
- [x] Locate existing Bluehost PHP architecture in Issues README.
- [x] Add a Contact-local PHP working draft.
- [x] Remove third-party FormSubmit from V2/V3 prototypes.
- [ ] Resolve endpoint naming / shared-helper architecture with Issues.
- [ ] Confirm Bluehost domain, document root, PHP runtime and email product.
- [ ] Review PHP token replay, timing, rate-limit and CORS behavior.
- [ ] Deploy the PHP endpoint to Bluehost.
- [ ] Wire V2 to fetch token + JSON POST + branded response.
- [ ] Integrate or reconcile V3 with the existing issue-intake form.
- [ ] Test keyboard, touch, screen reader, responsive layout and themes.
- [ ] Validate social previews.

## Changelog

### 2026-12-24
- Rechecked the live `gh-pages` branch rather than relying on the repository's `main` branch.
- Preserved the original live Contact page as V1.
- Created V2 and V3 on the GitHub Pages branch; V2 is the primary Contact route.
- Added V2 and V3 temporary links to the Sandbox index.
- Located the actual Issues stylesheet at `sandbox/issues/issues.css` and added it as a temporary cascade-audit dependency.
- Confirmed the existing Issues README already documents the Bluehost PHP + PHPMailer architecture and a detailed `contact.php` proof of concept.
- Added `contact.php` as a Contact-local working draft, with no credentials or private config.
- Removed FormSubmit from V2/V3; their submission controls remain disabled until the first-party backend is deployed.
- Added the backend architecture, caveats, open endpoint naming decision, and cross-reference to this README and the Issues documentation.


## Route correction — 2026-12-24

- Restored the original V1 HTML to `/contact/index.html`; only the page's social-preview metadata was updated (chip logo, title, description, canonical URL, and Twitter card).
- Removed `/contact/v1/index.html`. V1 now lives at the original base path so its relative references to `../greybox`, `../css`, and `../../style-guide` resolve correctly.
- Rebuilt `/contact/v2/index.html` from the V1 page shell. It retains the parallax body, animated gradient hero, two-column layout, footer, scripts, and original shared stylesheet order. Its new form markup uses the existing `.form`, `.form__pane`, `.form__container`, `.form__section`, `.field`, `.field__input`, `.field__label-wrap`, and `.field__label` classes.
- Commented out the Issues stylesheet in V2 and removed the separate Contact stylesheet from its active stack. V2 now tests the existing styles without those two layers.
- V2's submit control remains disabled; it is a visual markup experiment, not a working submission endpoint.
