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

Start with the lightest delivery path that meets the actual need: **Formspree (or a similar hosted form endpoint) + its built-in spam controls** is the quickest proof of concept. If we want to own validation and routing while keeping GitHub Pages static, move to a **Cloudflare Worker + private email provider + honeypot + rate limiting**. Add Turnstile only if spam justifies it. Firebase is a valid alternative, but it is not inherently lighter for this one-form use case. Keep the mouse/pointer idea as a low-weight, privacy-conscious signal alongside keyboard and touch interaction—not a gate that a visitor must pass.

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


---

## 6. Platform choices — implementation lift and fit

Scores below are estimates for this project, not vendor difficulty ratings. **Lift:** 1 = very little work; 10 = substantial engineering, setup, and testing. Operational complexity describes ongoing configuration/maintenance. Expansion fit describes how well the option can grow into account authorization and more involved routing.

| Option | Lift / 10 | Operational complexity | Expansion fit | Best use |
|---|---:|---|---|---|
| `mailto:` link | 1 | Very low | 1 | Emergency fallback only; opens the visitor's mail app and cannot reliably submit/store a message. |
| **Formspree** | **2** | Very low | 3 | Fastest real submission test from a static HTML form. Hosted processing, inbox notifications, and built-in spam controls. |
| **Web3Forms** | 2 | Very low | 2 | Similar static-form approach; check current anti-spam recommendations and service limits before choosing. |
| **EmailJS** | 3 | Low | 2 | Browser-triggered email templates without building an endpoint. Public client configuration is expected, so origin restrictions, rate limits, CAPTCHA, and template restrictions matter. |
| **Cloudflare Worker + email API** | 4 | Low–moderate | 9 | Best balance if we want our own endpoint, validation, routing, OAuth callbacks, and secrets while keeping the site static. |
| **Netlify Function** | 4 | Moderate | 7 | Good if we decide to host/deploy the site or backend with Netlify. A separate Netlify function can still be called from GitHub Pages. |
| **Firebase HTTPS Function + email provider** | 5 | Moderate | 8 | Good if we expect to use Firebase Auth, Firestore, App Check, and account-linked data as the project grows. |
| **AWS Lambda + API Gateway** | 7 | High | 9 | Flexible, but too much setup for the initial contact form unless AWS is already part of the stack. |

### What "lightweight" means here

There are two useful first-release paths:

**Path 1 — prove the form works (lowest lift)**
1. Keep the page on GitHub Pages.
2. Create a hosted form endpoint with Formspree.
3. Point the form at its endpoint and map the current issue/contact fields.
4. Enable its spam controls and configure private email notifications.
5. Test issue and contact submissions, mobile layout, validation, and failure states.

This avoids writing and deploying a backend. It is a good first milestone if the immediate goal is simply to receive submissions reliably. It gives us less control over custom challenge logic and OAuth callbacks.

**Path 2 — own the intake backend (recommended foundation for expansion)**
1. Keep the frontend on GitHub Pages.
2. Deploy one Cloudflare Worker endpoint (the page does not need to move to Cloudflare Pages).
3. Store email-provider credentials and future OAuth client secrets as Worker secrets.
4. Validate and route issue/contact payloads in the Worker.
5. Start with honeypot + conservative timing + rate limits; add Turnstile only if necessary.
6. Forward messages to a private inbox or queue.

This has a little more initial lift but gives us a backend that can later host OAuth callback routes and provider integrations. Sending email through Cloudflare's own Email Service currently requires using Cloudflare DNS for the sending domain; an external transactional email API (for example, Resend or Postmark) may be simpler if DNS is staying elsewhere.

### Cloudflare vs. Firebase

| Consideration | Cloudflare Worker | Firebase Functions |
|---|---|---|
| Static GitHub Pages frontend | Works directly as an external API endpoint | Works directly as an external API endpoint |
| Basic HTTP form handler | Small Worker with a `fetch()` handler | HTTPS Function with an HTTP handler |
| Secrets | Worker secrets / environment bindings | Secret Manager integration / function secrets |
| Bot protection | Turnstile integrates naturally; Siteverify must run server-side | App Check can protect Firebase resources/functions; web App Check can use reCAPTCHA providers |
| Future OAuth callbacks | Good fit for redirect/callback endpoints | Also possible |
| Data storage | Optional KV, D1, R2, Queues, or external service | Firestore / other Firebase services |
| Best reason to choose it | Small, independent backend with little platform surface | We want Firebase Auth, Firestore, App Check, and related Firebase services anyway |

Firebase App Check is not a CAPTCHA form widget or a replacement for validating form fields. It helps establish that requests come from an attested app instance; it can complement authentication and server-side abuse controls. For a public anonymous form, still implement request validation, quotas/rate limits, and spam handling.

---

## 7. Account selection and identity: the important distinction

The future account picker can let a visitor choose **which identity they want to share as their reply/contact identity**. A provider sign-in redirects the visitor to that provider, they authenticate there, and they approve the requested permissions. The provider returns the visitor to our callback URL; our backend exchanges the authorization code and retrieves only the permitted profile fields.

That process can establish that the visitor controls or has authenticated with an account at that provider. It does **not** automatically mean our website can send a message through that provider.

There are three separate capabilities:

1. **Sign-in / identity:** authenticate the visitor and retrieve a stable provider ID and permitted profile details.
2. **Contact reference:** attach the verified profile URL, display name, or email to the submission so we can reply manually.
3. **Send through provider:** use a separate messaging/email API, with its own scopes, permissions, partner approvals, policy rules, and often billing.

The first two are a realistic future enhancement. The third is provider-specific and often restricted. The form should not promise "send this message through X/LinkedIn/YouTube" merely because the visitor signed in with that service.

### Suggested account-picker experience

- Initial choice: **Continue without connecting an account** or choose a provider.
- Provider choices: X, LinkedIn, GitHub, Google (Gmail / YouTube identity), and phone/SMS verification.
- Explain exactly what will be shared before redirecting: for example, "Share your public profile name, profile URL, and provider account ID."
- Request the smallest possible permission set. Do not request permission to read inboxes or send messages just to retrieve a basic profile.
- Return to the form with the verified profile preview and let the visitor confirm whether to attach it.
- Allow the visitor to remove the profile or continue without it.
- Keep provider access tokens and refresh tokens server-side; do not store them in public JavaScript or send them to the issue register.
- Store only the minimum identity result needed for the submission (provider, stable subject/user ID, display name, profile URL if available, verification timestamp, and consent context). Avoid retaining access tokens if the integration only needs a one-time profile lookup.

A possible data shape:

```json
{
  "submissionType": "issue",
  "contactIdentity": {
    "provider": "github",
    "providerUserId": "provider-issued-id",
    "displayName": "Example Person",
    "profileUrl": "https://github.com/example",
    "verifiedAt": "server-generated timestamp"
  }
}
```

This is illustrative only. The server must create the verified identity record from the OAuth response; never trust a browser-supplied `verified: true` flag or profile URL.

---

## 8. Provider-by-provider feasibility

### X (formerly Twitter)

**Profile retrieval lift: 5/10. Direct-message sending lift: 8/10 (access and policy dependent).**

- Use X OAuth 2.0 Authorization Code with PKCE for a web application. The visitor is redirected to X, approves the requested scopes, and returns to our registered callback.
- Use the authenticated-user endpoint (commonly `GET /2/users/me`) to retrieve the authorized account's user ID and permitted profile fields.
- Store the user ID and a profile URL such as `https://x.com/{username}` as a contact reference.
- Request only the scopes needed for identity. Email availability is not guaranteed and may require additional access/conditions.
- X has Direct Message API endpoints, but DM access requires explicit user authorization and the relevant API access/plan. It is not safe to assume that basic social sign-in includes permission to send DMs. Review current pricing, endpoint access, and developer terms before making this a feature.

**Practical first version:** X sign-in to attach a verified profile; show the profile link to the maintainer for manual follow-up. Treat automated DM delivery as a separate, later project.

References:
- [X API overview and access categories](https://help.x.com/en/rules-and-policies/x-api)
- [X developer documentation](https://docs.x.com/)
- [X API v2 authenticated user endpoint](https://docs.x.com/x-api/users/get-me)
- [X OAuth 2.0 Authorization Code with PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code)
- [X Direct Messages API](https://docs.x.com/x-api/direct-messages/introduction)

### LinkedIn

**Profile retrieval lift: 4/10. Direct member messaging lift: 9/10 or unavailable for a general app.**

- LinkedIn's Sign In with LinkedIn using OpenID Connect supports `openid`, `profile`, and `email` (subject to product access and member consent).
- The ID token / UserInfo response can provide a stable subject ID, name, profile picture, and potentially email. Email fields are optional.
- LinkedIn explicitly notes that this sign-in feature authenticates the member to our application; it should not be marketed as proof of a real-world identity.
- Standard self-service permissions do not grant a general-purpose member inbox/DM API. Some communications APIs and invitations are restricted to approved partners. LinkedIn Pages messaging is available through specific approved partner integrations.
- Do not automate the LinkedIn website or scrape a profile as a workaround.

**Practical first version:** LinkedIn sign-in for a profile identity and manual follow-up. Do not plan around automated personal LinkedIn messages unless LinkedIn approves the required access.

References:
- [Sign In with LinkedIn using OpenID Connect](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2)
- [Getting access to LinkedIn APIs and permissions](https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access)
- [LinkedIn Invitations API — approved partner restriction](https://learn.microsoft.com/en-us/linkedin/shared/integrations/communications/invitations)
- [LinkedIn Pages messaging integrations](https://www.linkedin.com/help/linkedin/answer/a6246714)

### GitHub

**Profile retrieval lift: 3/10. Creating a GitHub issue in an authorized repository: 5/10.**

- GitHub OAuth / GitHub App user authorization can identify the visitor. The backend can call `GET /user` using the access token and retrieve their authenticated account details.
- Request the minimum scope needed. Public profile identity may not require broad private-repository access; avoid requesting `repo` access for this form.
- GitHub does not provide a general-purpose personal direct-message API for arbitrary users.
- A useful alternative is to create an issue in a repository where the visitor has permission, but this is not a private message and requires the appropriate repository access. For our intake, it is safer to receive the submission privately and create an internal issue only after review.

**Practical first version:** GitHub sign-in to attach a verified username/profile. Optionally, in a later maintainer-only workflow, create an issue in our own repository using a server-side GitHub App installation token after approval.

References:
- [GitHub OAuth web application flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps)
- [GitHub REST API — get the authenticated user](https://docs.github.com/en/rest/users/users#get-the-authenticated-user)
- [GitHub REST API — create an issue](https://docs.github.com/en/rest/issues/issues#create-an-issue)

### Google account — Gmail and YouTube

**Basic Google profile retrieval lift: 3/10. YouTube channel retrieval lift: 4/10. Sending through Gmail: 8/10.**

Gmail and YouTube are not separate Google identity providers. They are services under the same Google account. A single Google OpenID Connect sign-in can identify the Google account and provide basic profile information (subject ID, name, picture, and optionally email). If the visitor wants to attach a YouTube channel, request YouTube-specific permission separately and use the YouTube Data API.

- For basic identity, use Google OpenID Connect with `openid profile email`.
- For a YouTube channel, request the narrow YouTube read-only scope and call `channels.list` with `mine=true`. This returns the authenticated user's channel information when a channel is associated with the account.
- Google identity does not automatically grant Gmail access or permission to send email.
- Sending mail as the visitor requires Gmail API authorization with a send scope (for example, `gmail.send`), followed by a call to `users.messages.send`. This is a sensitive scope and can trigger Google's OAuth app verification requirements. Do not ask for this permission merely to collect an email address.
- YouTube channel retrieval is possible; using YouTube as a direct-message channel is not a supported general-purpose messaging plan. Do not assume the API can send a private message to a channel owner.

**Practical first version:** Google sign-in to retrieve a verified email (when provided) and optionally a YouTube channel identity. Use the email as a reply address. Do not send mail through the visitor's Gmail account unless that is a clearly explained, separately authorized feature.

References:
- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [Google OAuth 2.0 web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server)
- [YouTube API authorization](https://developers.google.com/youtube/data/guides/authentication)
- [YouTube channels.list and authenticated channel lookup](https://developers.google.com/youtube/v3/docs/channels/list)
- [Gmail API scopes and verification requirements](https://developers.google.com/workspace/gmail/api/auth/scopes)
- [Gmail API — send a message](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send)

### Phone / SMS

**Phone ownership verification lift: 4/10. Sending a message from the visitor's own SMS number: not a normal web API feature.**

- A phone number field alone does not prove ownership.
- A one-time passcode (OTP) sent to the number and checked by a verification provider can establish that the visitor currently controls that number or can receive its messages.
- Twilio Verify is one option; other providers offer similar verification.
- This verifies access to the phone number, not a person's legal identity or ownership of a social account.
- A website cannot silently send an SMS from the visitor's phone number. For a user-composed message, a `sms:` link can open the device's messaging app with a recipient/body prefilled, but the visitor must review and send it.
- If our backend sends SMS through Twilio, it sends from a number/service we control, not the visitor's own number.

**Practical first version:** Offer phone OTP only if a phone contact route is genuinely useful. Otherwise, accept a phone number as an optional reply detail and label it unverified until an OTP check is completed.

References:
- [Twilio Verify API — send and check verification codes](https://www.twilio.com/docs/verify/api)
- [Twilio Verify quickstart](https://www.twilio.com/docs/verify/quickstarts)

---

## 9. A staged identity roadmap

Do not build all provider integrations at once. Each provider has its own app registration, redirect URI, consent screen, scope rules, token lifecycle, and review process.

**Stage 0 — no account connection**
- Allow a visitor to submit without creating an account.
- Keep the existing preferred contact method and optional profile URL fields.
- Label manually entered profiles as unverified.

**Stage 1 — one identity provider**
- Start with Google or GitHub as the first OAuth integration.
- Use a server-side authorization-code flow, state validation, and PKCE where supported.
- Retrieve the provider's basic profile and return only the needed identity fields to the form.
- Keep the existing manual contact path available.

**Stage 2 — add providers**
- Add X and LinkedIn through separate OAuth connections.
- Normalize their results into one internal `contactIdentity` shape while retaining provider-specific IDs.
- Add Google YouTube channel lookup as an optional extension of Google sign-in.
- Add phone OTP only if the use case warrants the added cost and friction.

**Stage 3 — actual outbound messaging**
- Evaluate each provider's messaging API separately.
- Confirm API access, scopes, partner approval, pricing, rate limits, and terms before designing the UI around it.
- If a provider does not allow a general-purpose send operation, keep the verified profile as a manual reply reference.
- Never collect a provider password, scrape a logged-in browser session, or ask for broad mailbox access just to send a contact message.

### OAuth security checklist

- Use Authorization Code flow with PKCE where supported; validate a cryptographically random `state` value on every callback.
- Register exact HTTPS redirect URIs and reject unexpected callback destinations.
- Exchange authorization codes on the backend. Keep client secrets and tokens in server-side secret storage.
- Validate ID-token signature, issuer, audience, expiry, and nonce where applicable.
- Request least-privilege scopes and explain them before redirecting.
- Handle denied consent, expired codes, revoked tokens, and provider API errors.
- Do not persist provider access/refresh tokens unless a later feature truly needs ongoing API access. For one-time profile retrieval, discard tokens after the lookup when possible.
- Provide a disconnect/remove action and a privacy notice explaining what profile information is retained.

---

## 10. Walkthroughs and implementation references

These are starting points for reading or following along. Some tutorials use a different frontend framework, but the backend/form concepts transfer to our static HTML page.

### Fastest static-form walkthrough
- [Cloudflare Pages tutorial: Add an HTML form with Formspree](https://developers.cloudflare.com/pages/tutorials/add-an-html-form-with-formspree/) — plain HTML form, hosted endpoint, notifications; closest to the existing GitHub Pages form.
- [Formspree: Honeypot spam filtering](https://help.formspree.io/articles/building-your-form/honeypot-spam-filtering/) — built-in spam protection and honeypot configuration.
- [EmailJS: abuse and spam protection FAQ](https://www.emailjs.com/docs/faq/does-emailjs-expose-my-account-to-spam/) — origin restrictions, rate limits, and CAPTCHA options.

### Cloudflare backend
- [Cloudflare Workers — get started](https://developers.cloudflare.com/workers/get-started/guide/) — create and deploy a small HTTP endpoint.
- [Cloudflare Workers tutorials](https://developers.cloudflare.com/workers/tutorials/) — includes email sending walkthroughs and API examples.
- [Cloudflare Turnstile — server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) — mandatory Siteverify step; client token alone is not protection.
- [Cloudflare Email Service — send email](https://developers.cloudflare.com/email-service/get-started/send-emails/) — Worker binding, REST, and SMTP. Note the Cloudflare DNS requirement for Email Service domain onboarding.

### Firebase backend
- [Firebase Functions — HTTP requests](https://firebase.google.com/docs/functions/http-events) — expose an HTTPS endpoint that accepts form POST requests.
- [Firebase Functions — callable functions](https://firebase.google.com/docs/functions/callable) — callable client integration and App Check guidance.
- [Firebase App Check for web with reCAPTCHA v3](https://firebase.google.com/docs/app-check/web/recaptcha-provider) — initialize App Check, monitor metrics, then enable enforcement.
- [Firebase App Check overview](https://firebase.google.com/docs/app-check) — what it protects and how it fits into Firebase services.

### Video walkthrough
- [Colby Fayock: Send Emails with SendGrid & Next.js Serverless Functions — Contact Form Tutorial](https://www.youtube.com/watch?v=QrVYLLpoyMw) — a walkthrough of form submission, a serverless API route, email-provider setup, and environment variables. Published in 2021 and uses Next.js; use it for the serverless email pattern, not as a copy/paste implementation for GitHub Pages.

### OAuth / account identity walkthroughs
- [GitHub: Authorizing OAuth apps](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) — redirect, callback, code exchange, and user authorization.
- [Google: OAuth 2.0 web-server flow](https://developers.google.com/identity/protocols/oauth2/web-server) — server-side authorization code flow and state validation.
- [LinkedIn: OpenID Connect sign-in](https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2) — profile and email claims.
- [X: OAuth 2.0 Authorization Code with PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code) — provider authorization and callback.
- [Twilio: Verify API](https://www.twilio.com/docs/verify/api) — phone OTP send/check lifecycle.

---

## 11. Proposed decision

For this project, I would keep two viable first-release choices open:

1. **Fastest validation:** Formspree + the existing form, with built-in spam controls. Use this to validate the content model, notification flow, and user experience before investing in a backend.
2. **Best foundation for expansion:** A Cloudflare Worker + external email API + server-side validation, honeypot, and rate limiting. Add Turnstile only if observed spam justifies it. Keep the endpoint's internal contract provider-neutral so OAuth callbacks can be added later.

I would not start with Firebase unless we already decide that Firebase Auth / Firestore will be part of the broader site architecture. It is a sound platform, but App Check plus Functions plus an email provider is more machinery than a basic static contact form needs.

For account selection, the first meaningful milestone should be **Google or GitHub sign-in that retrieves a profile and attaches it to a private submission**. That proves the OAuth callback, identity normalization, consent, and token-handling architecture. It does not require sending a message through the external platform. Add other providers only after that flow is stable.
