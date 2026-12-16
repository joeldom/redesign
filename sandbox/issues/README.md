# Issues & Contact Intake — Implementation Notes

**Status:** Planning document  
**Current page:** [Issues & Work](https://joeldom.github.io/redesign/sandbox/issues/)  
**Frontend:** Static HTML/CSS/JavaScript on GitHub Pages  
**Purpose:** Plan a lightweight, serverless submission flow that can accept both issue reports and general contact messages.

---

## 1. The intended shape

The issue form can double as the site's contact form without making every message look like a bug report. Use one submission pipeline with an explicit intent:

- `submissionType: "issue"` — issue, enhancement, feature idea, concept, or experiment. Collect the relevant page, description, desired outcome, and optional reply details.
- `submissionType: "contact"` — general message or inquiry. Collect a subject/message and the minimum reply details needed.

The UI can present the two entry points separately (for example, **Submit an issue** and **Contact**) while sharing the same form components, validation utilities, serverless endpoint, bot checks, and delivery infrastructure. The selected intent determines which fields are shown and how the submission is routed.

A successful submission should go to a **private inbox or review queue**, not directly into the public work register or `issues.json`. Review, filter, deduplicate, and approve issue submissions before publishing them. Contact messages should remain private correspondence.

### Recommended request flow

```text
Issue / Contact entry point
          |
          v
Shared form + client-side convenience checks
          |
          v
Serverless endpoint (authoritative validation)
          |
          +--> rate limit / origin checks
          |
          +--> bot and interaction signals
          |
          v
Private inbox or review queue
          |
          +--> Contact: private response
          |
          +--> Issue: human triage -> approved work register
```

The browser is untrusted. Client-side validation improves the experience, but the endpoint must repeat all meaningful validation and make the final accept/reject decision.

---

## 2. Lightweight bot-resistance concepts

These are complementary techniques, not mutually exclusive products. A practical first version can combine several of them without introducing a frustrating CAPTCHA puzzle.

### Concept A — Honeypot + minimum completion time

**Effort:** Very low  
**Friction for a real visitor:** Almost none

Add a visually hidden, accessible-to-bots-but-not-people field such as `website` or `company_url`. Humans should never see or fill it; a basic automated form filler may populate every field it finds. If it contains a value, flag or reject the request.

Also record when the form was rendered and how long it took to submit. An immediate submission can be suspicious, especially when combined with a filled honeypot or other signals.

**Implementation notes**
- Keep the honeypot out of keyboard navigation and the accessibility tree (for example, use a carefully implemented visually hidden/off-screen pattern rather than simply hiding a field with `display:none`).
- Give the field an ordinary-looking name, but do not rely on obscurity as the defense.
- Record a form-issued timestamp; have the endpoint evaluate elapsed time. Do not trust a client-supplied timestamp by itself.
- Avoid a strict time cutoff that rejects fast typists, autofill, or assistive-technology users. Treat timing as a risk signal.

**Limit:** Sophisticated bots can skip the honeypot and wait before submitting. This is inexpensive noise reduction, not proof of a person.

### Concept B — Mouse / pointer activity as a soft interaction signal

**Effort:** Low to moderate  
**Friction for a real visitor:** None when implemented as a signal only

This is the movement-based idea: while the form is open, listen for a small amount of pointer activity and summarize it. For example, track whether there were pointer events, the elapsed interaction window, the number of distinct movement samples, and whether activity occurred around the form.

The browser can combine those observations with a per-form nonce and submit a compact interaction summary. The endpoint can use that summary as one input to a risk score.

**Possible client-side observations**
- Pointer event count (with a sensible cap).
- Number of distinct positions or coarse movement samples.
- Time between form render, first interaction, and submit.
- Whether the visitor interacted with the form controls.
- Optional touch and keyboard activity signals, recorded separately.

**Important implementation details**
- Do not upload a detailed mouse trail, coordinates, or a behavioral fingerprint. Coarse counters and elapsed-time bands are enough for this purpose.
- Do not require mouse movement. Touchscreens, keyboard-only use, switch devices, screen readers, and browser automation used for legitimate accessibility all need a valid path.
- If there is no pointer movement, that should not automatically fail the submission. Keyboard or touch interaction can provide equivalent evidence that the form was used.
- Do not describe this as human verification. A script can synthesize pointer events, and a real person can submit without moving a mouse.
- Keep the client payload small; the server should validate bounds and reject impossible or malformed values.

**Limit:** This is an inexpensive behavioral hint, not a security boundary. It is most useful when combined with the honeypot, timing, rate limits, and a server-verified challenge.

### Concept C — Per-form nonce + server-verified interaction challenge

**Effort:** Moderate  
**Friction for a real visitor:** Low; can be invisible

When the form loads, request a short-lived challenge from the serverless endpoint. The endpoint creates a cryptographically random nonce and stores or signs enough information to validate it later. The browser returns the nonce with the form submission and a small interaction summary.

A more deliberate version can ask the browser to complete a tiny proof-of-work task: find a value that, when combined with the nonce, produces a hash with a specified prefix. The endpoint verifies the result and enforces an expiry and difficulty limit.

**Possible sequence**
1. Browser requests a challenge.
2. Endpoint returns a random, short-lived nonce and challenge parameters.
3. Browser records ordinary interaction signals and optionally performs the bounded proof-of-work.
4. Browser submits the form, nonce, proof, and interaction summary.
5. Endpoint verifies the nonce, expiry, proof, request shape, and rate limit before accepting the message.

**Critical security distinction:** A random number generated only in JavaScript does not prove a human was present. A bot can generate one too. The value needs to be tied to a server-issued, short-lived challenge and checked by the endpoint. Any signing secret must stay server-side.

**Limit:** Proof-of-work can consume battery and CPU, especially on mobile. Keep it optional/adaptive, bounded, and easy to bypass for legitimate low-risk submissions. A signed nonce alone prevents some replay and stale-form abuse, but does not establish that a human completed the form.

### Concept D — Managed challenge such as Cloudflare Turnstile

**Effort:** Moderate  
**Friction for a real visitor:** Usually low; can run in a managed/invisible mode

A managed anti-bot service can evaluate browser and request signals and issue a token. The form submits that token along with the message. The serverless endpoint sends the token to the provider's verification API using a secret stored as an environment variable.

For a GitHub Pages site, Cloudflare Turnstile paired with a Cloudflare Worker or Pages Function is a natural option to investigate. The static page can remain static; the Worker handles verification and delivery.

**Implementation notes**
- Add the provider's public site key to the frontend; keep the secret key in server-side environment variables.
- Verify every token server-side. Merely receiving a token in the browser is not verification.
- Check the provider's verification response and expected hostname/action where supported.
- Handle expired, missing, or failed tokens with a clear retry path.
- Keep an accessible fallback and test the experience on mobile and with assistive technology.

**Limit:** This adds a third-party dependency and provider configuration. It is still worth considering if spam becomes a problem or if we want a stronger managed layer than home-grown interaction heuristics.

### Concept E — Rate limits, duplicate detection, and delivery safeguards

**Effort:** Low to moderate  
**Friction for a real visitor:** None in normal use

This is not a CAPTCHA, but it is an important layer. Apply controls at the serverless endpoint so repeated automated requests cannot flood the inbox.

**Useful controls**
- Rate-limit by a privacy-conscious key such as a hashed/truncated network identifier, with short and longer windows. Avoid retaining raw IP addresses unless there is a clear operational need.
- Enforce request-body size limits, field length limits, allowed submission types, and content-type expectations.
- Validate email, URL, and phone formats server-side; normalize URLs and reject unexpected schemes.
- Add a short-lived idempotency key or submission identifier to reduce accidental duplicate delivery.
- Detect repeated identical messages and obvious bursts without automatically discarding legitimate follow-ups.
- Send to a private email destination or private queue. Never expose the destination, provider credentials, or API secrets in frontend JavaScript.
- Escape or safely render submitted text in any review interface; treat all submitted content as untrusted.
- Log operational outcomes (accepted, rejected, provider error) without logging message contents unnecessarily.

**Limit:** Rate limiting is not identity verification. It makes abuse more expensive and helps protect the delivery system.

---

## 3. Serverless implementation routes

The frontend can remain on GitHub Pages. A small serverless endpoint receives the POST request, validates it, performs bot checks, and forwards accepted messages to a private destination.

| Route | What it provides | Considerations |
|---|---|---|
| **Cloudflare Worker / Pages Function** | A lightweight endpoint close to the static site; can integrate with Turnstile, rate limiting, and email/queue services. | Strong candidate if we want to keep the site static and own the validation flow. Requires Cloudflare configuration and server-side secrets. |
| **Netlify Function** | A serverless function that can receive the form and call an email or storage provider. | Straightforward if the site or endpoint is hosted through Netlify; may mean introducing another deployment surface. |
| **Hosted form service (for example, FormSubmit or Formspree)** | Fastest way to test delivery without writing a backend. | Check spam controls, privacy, quotas, custom validation, and whether server-side verification/rate limits meet our needs. Less control over the full pipeline. |
| **AWS Lambda / API Gateway** | Flexible endpoint with access to AWS email, queues, and storage services. | More configuration and operational surface than this small form likely needs initially. |

A hosted form service is useful for a quick delivery experiment, but it should not be confused with a fully controlled serverless workflow. Before choosing one, confirm how it handles spam, data retention, notification delivery, and custom validation.

---

## 4. Suggested first implementation

A sensible progression is to keep the first release small and add friction only if actual spam warrants it.

**Phase 1 — Establish delivery**
- Keep the current static form UI and its disabled submit state until an endpoint exists.
- Add a clear intent value for issue vs. contact.
- Connect a serverless endpoint to a private email destination or review queue.
- Validate required fields, lengths, allowed types, and contact details on the server.
- Add a honeypot, conservative timing check, request-size limit, and basic rate limiting.
- Return clear success and retry states; do not claim success until the endpoint confirms acceptance.

**Phase 2 — Add stronger bot signals**
- Add a short-lived server-issued nonce.
- Record coarse pointer/touch/keyboard interaction signals without collecting a detailed movement trace.
- Combine those signals with timing and honeypot results into a risk score.
- Prefer a soft challenge or review/hold path over rejecting every unusual interaction.

**Phase 3 — Add managed verification if needed**
- Evaluate Turnstile and verify its token in the Worker/Function.
- Use stronger checks only when the risk score or abuse pattern warrants them.
- Monitor false positives and provide an accessible retry path.

**Phase 4 — Triage and integrate**
- Keep contact messages private.
- Route issue submissions to a private review queue.
- Manually approve and deduplicate before updating `issues.json`.
- Consider GitHub issue creation only as a server-side, post-approval action. Never put a GitHub token in the static site.

### Initial recommendation

Start with **Cloudflare Worker + Turnstile (or a honeypot-first Worker if we want to avoid a challenge initially) + server-side rate limiting + private email/review delivery**. Keep the mouse/pointer idea as a low-weight, privacy-conscious signal alongside keyboard and touch interaction—not a gate that a visitor must pass.

This provides a clear path from a simple static form to a more capable serverless intake without prematurely building a custom identity-verification system.

---

## 5. Security and privacy guardrails

- No API keys, provider secrets, signing keys, email credentials, or GitHub tokens in HTML, CSS, browser JavaScript, or public JSON.
- Do not treat a profile URL as proof of account ownership. It is a reply reference only. OAuth verification is a separate, optional future feature.
- Do not require visitors to sign in or solve a puzzle just to send a normal message.
- Do not make mouse movement mandatory; support keyboard, touch, assistive technology, and reduced-motion preferences.
- Collect only the data needed to understand the submission and reply. Avoid detailed pointer trajectories or invasive browser fingerprinting.
- Publish an appropriate privacy notice before collecting and retaining submissions.
- Validate and sanitize on the server. Browser checks are for usability, not trust.
- Keep the intake endpoint separate from public write access to the site repository and work-register data.

## Related files

- `index.html` — current issue register and intake form prototype, including the in-page architecture comments.
- `issues.js` — issue register interactions.
- `issues.css` — page and form presentation.

*This document describes options and a proposed progression. No endpoint, CAPTCHA provider, email delivery, storage, or submission processing is connected by this README alone.*
