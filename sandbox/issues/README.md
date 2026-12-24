# Issues & Contact Intake — Implementation Notes

**Status:** Planning document  
**Current page:** [Issues & Work](https://joeldom.github.io/redesign/sandbox/issues/)  
**Frontend:** Static HTML/CSS/JavaScript on GitHub Pages  
**Purpose:** Plan a lightweight form-submission flow that can accept both issue reports and general contact messages.

---

## 1. The intended shape

<badge color="success">Primary implementation direction</badge>

**Decision: use Bluehost PHP for the backend.** Keep the existing site and form on GitHub Pages, send submissions to a PHP endpoint hosted on the Bluehost shared-hosting account, and have PHP deliver accepted submissions to a fixed private inbox. Use authenticated SMTP through PHPMailer for the production implementation. The detailed setup, file layout, credentials, and proof-of-concept examples are in [Section 12 — Bluehost PHP implementation](#12-bluehost-php-implementation-on-bluehost-2026-12-16).

This is the selected direction, not just one option under consideration. Cloudflare, Netlify, Firebase, and hosted form services remain reference alternatives only; they are not the planned v1 backend.

The issue form can double as the site's contact form without making every message look like a bug report. Use one submission pipeline with an explicit intent:

- `submissionType: "issue"` — issue, enhancement, feature idea, concept, or experiment. Collect the relevant page, description, desired outcome, and optional reply details.
- `submissionType: "contact"` — general message or inquiry. Collect a subject/message and the minimum reply details needed.

The UI can present the two entry points separately (for example, **Submit an issue** and **Contact**) while sharing form components, validation utilities, bot checks, and delivery infrastructure. The general contact form is reusable site-wide: it can appear on multiple pages, in a footer, or in a modal, and each instance can submit to the same contact endpoint. The issue form can also be embedded wherever it is useful while retaining its separate issue-specific fields and endpoint. Each form automatically includes a `sourcePage` value so the notification identifies the page path where the visitor submitted it. The selected intent determines which fields are shown and how the submission is routed.

A successful submission should go to a **private inbox or review queue**, not directly into the public work register or `issues.json`. Review, filter, deduplicate, and approve issue submissions before publishing them. Contact messages should remain private correspondence.

### Recommended request flow

```text
GitHub Pages — Issue / Contact entry point
          |
          v
Shared form + client-side convenience checks
          |
          | HTTPS fetch() POST
          v
Bluehost — PHP endpoint (authoritative validation)
          |
          +--> exact-origin / request checks
          +--> field validation and normalization
          +--> honeypot / timing checks
          +--> rate limiting
          |
          v
PHPMailer — authenticated Bluehost SMTP
          |
          v
Fixed private inbox
          |
          +--> Contact: private response
          |
          +--> Issue: human triage -> approved work register
          |
          v
GitHub Pages displays its own branded success / error state
```

The browser is untrusted. Client-side validation improves the experience, but the Bluehost PHP endpoint must repeat all meaningful validation and make the final accept/reject decision. It returns JSON so the visitor stays on the GitHub Pages form rather than being redirected to a separate confirmation page.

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

#### Practical how-to: collect a coarse pointer signal

The following is an implementation pattern for the existing form. It deliberately records counts and broad interaction evidence—not a replayable mouse trail. Keep this client-side summary alongside the submission payload; it is a hint for the Worker, not proof that the visitor is human.

**1. Add a small interaction collector to `issues.js`**

Attach listeners to the form element (not the whole document), and keep separate counts for mouse/pen pointer activity, touch, and keyboard use. Cap the counters so a long-open form cannot generate an unbounded value.

```js
function createInteractionSummary(form) {
  const summary = {
    pointerEvents: 0,
    pointerDowns: 0,
    touchEvents: 0,
    keyEvents: 0,
    formInteractions: 0
  };

  const cap = (value) => Math.min(value + 1, 100);

  form.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      summary.pointerEvents = cap(summary.pointerEvents);
    } else if (event.pointerType === "touch") {
      summary.touchEvents = cap(summary.touchEvents);
    }
  }, { passive: true });

  form.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      summary.pointerDowns = cap(summary.pointerDowns);
    } else if (event.pointerType === "touch") {
      summary.touchEvents = cap(summary.touchEvents);
    }
  }, { passive: true });

  form.addEventListener("keydown", () => {
    summary.keyEvents = cap(summary.keyEvents);
  });

  form.addEventListener("input", () => {
    summary.formInteractions = cap(summary.formInteractions);
  });

  return () => ({ ...summary });
}

// Initialize once the form exists:
const getInteractionSummary = createInteractionSummary(
  document.querySelector("#issue-form")
);
```

Use the actual form selector when wiring this into the page. If the form can be reset and reused, decide whether to reset the summary at that point; do not accidentally create duplicate listeners on each open.

**2. Include the summary in the POST body**

When building the existing submission object, add the snapshot returned by `getInteractionSummary()`:

```js
const payload = {
  // Existing validated form fields go here.
  interaction: getInteractionSummary()
};
```

Keep the visitor's message and contact fields separate from this metadata. Do not send pointer coordinates, timestamps for every event, device identifiers, or a movement trail.

**3. Evaluate it on the Worker**

The Worker should accept only the known numeric fields, clamp or reject values outside the documented range, and ignore missing or malformed interaction metadata without automatically rejecting the message. Combine it with server-measured elapsed time, the honeypot, nonce validity, and rate-limit results. A lack of pointer activity is normal for keyboard-only, touch, assistive-technology, and some privacy-focused browser sessions.

Do not trust client counters as authoritative: a script can fabricate them. The useful signal is whether several independent, low-cost indicators agree—not whether a visitor moved a mouse. Keep the form usable when JavaScript interaction events are unavailable, and never make pointer activity a submission requirement.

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

## 3. Alternative backend routes

**Bluehost PHP is the selected v1 backend.** The frontend remains on GitHub Pages; a PHP endpoint on the existing Bluehost shared-hosting account receives the POST request, validates it, performs abuse checks, and sends accepted submissions to the private inbox through authenticated SMTP. The options below are retained as alternatives and background research, not as equal recommendations.

| Route | What it provides | Considerations |
|---|---|---|
| **Cloudflare Worker / Pages Function** | A lightweight endpoint close to the static site; can integrate with Turnstile, rate limiting, and email/queue services. | Strong candidate if we want to keep the site static and own the validation flow. Requires Cloudflare configuration and server-side secrets. |
| **Netlify Function** | A serverless function that can receive the form and call an email or storage provider. | Straightforward if the site or endpoint is hosted through Netlify; may mean introducing another deployment surface. |
| **Hosted form service (for example, FormSubmit or Formspree)** | Fastest way to test delivery without writing a backend. | Check spam controls, privacy, quotas, custom validation, and whether server-side verification/rate limits meet our needs. Less control over the full pipeline. |
| **AWS Lambda / API Gateway** | Flexible endpoint with access to AWS email, queues, and storage services. | More configuration and operational surface than this small form likely needs initially. |

A hosted form service is useful for a quick delivery experiment, but it should not be confused with a fully controlled serverless workflow. Before choosing one, confirm how it handles spam, data retention, notification delivery, and custom validation.

---

## 4. Suggested first implementation

A sensible progression is to keep the first release small and add friction only if actual spam warrants it. The implementation target is the Bluehost PHP endpoint described in Section 12—not a generic serverless function.

**Phase 1 — Establish delivery**
- Keep the current static form UI and its disabled submit state until an endpoint exists.
- Add a clear intent value for issue vs. contact.
- Connect the Bluehost PHP endpoint to the fixed private inbox using authenticated SMTP / PHPMailer.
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

The preferred direction is **GitHub Pages frontend → Bluehost PHP endpoint → authenticated SMTP via PHPMailer → fixed private inbox**. The PHP endpoint returns JSON so the existing page can show its own branded success/error state. Bluehost shared hosting is already available, so there is no need to introduce a separate serverless platform for v1.

Keep the first release small: one PHP endpoint (or two clearly named endpoints if we keep the contact and issue POCs separate), server-side validation, a honeypot, conservative rate limiting, and private configuration outside the public webroot. Add stronger bot verification only if observed spam justifies it. Cloudflare Worker, Netlify, Firebase, and hosted form services remain alternatives, not the current plan. Keep mouse/pointer activity optional and privacy-conscious—not a gate that a visitor must pass.

This provides a controlled, branded intake flow without prematurely building a custom identity-verification system.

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
- Provider choices: X, LinkedIn, GitHub, Google (Gmail / YouTube identity), Discord, and phone/SMS verification.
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

### Discord

- Discord can be offered as an optional identity provider using Discord OAuth2 authorization-code flow.
- Request only the identity scopes needed for this form (typically `identify`); do not request guild membership, message history, or bot permissions as part of visitor sign-in.
- After the callback, retrieve the stable Discord user ID and permitted profile fields (such as username and avatar). Treat the ID as the durable identifier; usernames can change.
- Store the verified identity as contact metadata attached to the submission. Do not imply that signing in grants permission to DM the visitor or post on their behalf.
- Keep visitor sign-in separate from the maintainer Discord bot/agent integration described in Section 14. They are different OAuth/application concerns and should not share tokens or permission scopes.
- Official reference: [Discord OAuth2 documentation](https://discord.com/developers/docs/topics/oauth2).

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

## 11. Current decision — Bluehost PHP is the v1 path

The selected first release is **GitHub Pages frontend → Bluehost PHP endpoint → authenticated SMTP via PHPMailer → fixed private inbox**. The form submits in the background, PHP validates and sends the message, and the existing page displays its own branded success/error state. Bluehost shared hosting is the chosen backend host.

The two distinct proof-of-concept endpoints—`send-contact-message.php` and `submit-issue-report.php`—are documented in Section 12. They are learning/prototyping examples, not production-ready files. Before public release, confirm the Bluehost document root, PHP version, email product and SMTP settings; move credentials into a private config outside the webroot; and add the production security controls described in Section 12.

Cloudflare Worker, Netlify, Firebase, and hosted form services remain documented alternatives only. They are not the planned v1 route. Do not create a Bluehost cPanel API token for form submission; the PHP implementation needs mailbox credentials only if authenticated SMTP is used. The account-selection and provider-messaging roadmap is deferred because the current intake flow does not need OAuth or social-platform messaging.

The account-selection and provider-messaging roadmap is deferred. The current contact use case does not need OAuth, profile retrieval, or sending messages through social platforms. Revisit those capabilities only if a later issue-intake requirement makes them genuinely useful.


---

## 12. Bluehost PHP implementation — architecture and setup details (2026-12-16)

### User feedback and requirements

The original Cloudflare Worker recommendation assumed GitHub Pages was the only available hosting environment. That assumption was incomplete: the site owner also has a Bluehost hosting account and can host server-side PHP.

The architecture should preserve the existing GitHub Pages frontend while using the owner's Bluehost server for the request handler and email delivery. The goal is to keep the application code, validation rules, configuration, and delivery workflow under the owner's control rather than depending on a hosted form product or serverless platform.

Requirements:

- Keep the existing static GitHub Pages page and its branded in-page form experience.
- Send submissions to a fixed private inbox; use the visitor's validated email only as `Reply-To`.
- Host the request handler as PHP on Bluehost.
- Prefer authenticated SMTP through the Bluehost mail account/server, subject to confirming the actual email product and account settings.
- Do not introduce a database for v1.
- Do not persist message contents. Small file-based rate-limit state outside the public webroot is acceptable if needed.
- Keep all secrets and private configuration outside the public document root.
- Use server-side validation and abuse controls; browser checks and CORS are not security boundaries.
- Keep the implementation small enough to understand, maintain, back up, and deploy directly.

### Revised preferred architecture

**GitHub Pages frontend → Bluehost PHP endpoint → authenticated SMTP → private inbox.**

```text
GitHub Pages
  /redesign/sandbox/issues/
  index.html + issues.js + issues.css
          |
          | HTTPS fetch() POST (JSON)
          v
Bluehost public endpoint
  https://YOUR-DOMAIN.example/api/contact.php
          |
          +-- exact allowed Origin + POST / OPTIONS handling
          +-- request size and content-type checks
          +-- field validation and normalization
          +-- signed, short-lived form token
          +-- honeypot + conservative timing signal
          +-- file-based rate limit (outside public webroot)
          |
          v
Bluehost PHP mail handler
  PHPMailer over authenticated SMTP
          |
          v
Fixed private inbox
  visitor email is Reply-To, never From or To
          |
          v
GitHub Pages displays its own success / error state
```

The PHP endpoint is an ordinary server-side HTTP handler. It does not need WordPress, a plugin, a framework, or a database. The browser sends a request to the endpoint; PHP validates it and sends the email, then returns JSON. The visitor remains on the GitHub Pages page.

This is self-hosted application logic on the existing Bluehost account. Bluehost still operates the underlying hosting and mail infrastructure, but the endpoint code and its behavior are ours to maintain.

### Why Bluehost changes the recommendation

Bluehost's current documentation for shared hosting says PHP 8.5 is available and recommends moving away from deprecated PHP versions; the account's actual available version must be checked before deployment. Bluehost documents authenticated SMTP and encrypted SMTP settings, including port 465 with SSL/TLS and port 587 as an alternate submission port. Its cPanel email setup pages provide the account-specific mail server and connection details.

Bluehost also documents a shared-hosting outbound mail limit that starts at 200 messages per hour per domain (with plan-dependent options). A low-volume contact form should be comfortably below that limit, but it is still a hosting limit—not a delivery guarantee.

Relevant current documentation:
- [Bluehost: supported PHP versions and changing PHP](https://www.bluehost.com/help/article/php-config)
- [Bluehost: cPanel email setup and server settings](https://www.bluehost.com/help/article/email-application-setup)
- [Bluehost: SMTP sending troubleshooting and host/port settings](https://www.bluehost.com/help/article/bh-able-to-receive-but-not-send)
- [Bluehost: shared account mail limits](https://www.bluehost.com/help/article/bluehost-account-limits-summary)
- [cPanel: File Manager and home-directory layout](https://docs.cpanel.net/cpanel/files/file-manager/)

These docs are more current than older generic PHP mail tutorials. We should use the actual SMTP configuration displayed for the specific mailbox in Bluehost/cPanel rather than assuming every Bluehost email product uses the same hostname. In particular, Bluehost cPanel email and Bluehost Professional Email/Titan can have different SMTP hosts and settings.

### Proposed Bluehost file placement

The PHP endpoint must live under the document root of a domain or subdomain that points to the Bluehost account. The following is an example only; the actual document root and cPanel username must be confirmed in the account.

```text
/home/CPANEL_USERNAME/
  private/
    contact-config.php
    vendor/
      autoload.php
      phpmailer/...
    contact-rate-limits/
  public_html/
    api/
      contact.php
      .htaccess
```

- `public_html/api/contact.php` is the public HTTPS endpoint. The PHP source is executable by the server, not served as source when configured normally.
- `/home/CPANEL_USERNAME/private/contact-config.php` stores SMTP credentials, the fixed recipient, allowed origin, HMAC secret, and paths. It is outside `public_html`, so it cannot be fetched directly over HTTP.
- `private/vendor/` contains PHPMailer and its autoloader. It is also outside the public webroot.
- `private/contact-rate-limits/` contains small rate-limit state files only. It must not contain message bodies or personal submission archives.
- `.htaccess` can add defense-in-depth rules, but it does not replace PHP validation or correct file permissions.

If the domain uses a different document root (for example, an addon domain or subdomain), put `api/contact.php` under that domain's actual document root. Do not assume `public_html` is correct until checking Bluehost's domain settings.

**Important deployment rule:** never put the config file, SMTP password, HMAC secret, or rate-limit files inside the GitHub Pages repository or any publicly accessible directory. Use restrictive permissions appropriate to the hosting account (commonly 600 for the config file and 700 for private directories, where supported).

### Email delivery: use authenticated SMTP, not an exposed browser mail service

Use PHPMailer as a maintained PHP SMTP client rather than hand-building SMTP protocol commands or relying on a browser-side email service. PHPMailer is a library, not a hosted form provider: it runs on our Bluehost account and connects to the configured SMTP server over TLS.

- Install PHPMailer with Composer where SSH/Composer is available (`composer require phpmailer/phpmailer`), or upload a verified release and its required files if Composer is not available.
- Keep its `vendor` directory outside the public webroot if the hosting layout permits.
- Use the SMTP host shown by the actual mailbox's Bluehost **Connect Devices / Set Up Mail Client** screen.
- Use the full mailbox address as the SMTP username.
- Use the mailbox password or the specific app password required by that email product.
- Prefer SSL/TLS on port 465, or STARTTLS on port 587 when that is the configuration supplied for the account.
- Set `From` to a mailbox/domain address authenticated for sending. Set the visitor's validated email as `Reply-To`.
- Do not use the visitor's email address as `From`; that creates spoofing and DMARC/deliverability problems.

PHPMailer project and documentation: [github.com/PHPMailer/PHPMailer](https://github.com/PHPMailer/PHPMailer).

### No database for v1

A database is not required. PHP can validate a submission, send it through SMTP, and return a response without storing the message.

For basic rate limiting, use a small file under the private directory, keyed by an HMAC of the remote address rather than storing raw IP addresses. Lock the file while updating it to avoid concurrent-request races. Expire old entries. This stores only short-lived abuse-control metadata, not message contents.

If the account's filesystem permissions or concurrent traffic make file-based limits unreliable, we can begin with conservative endpoint limits and revisit a storage mechanism later. Do not add MySQL just to support the contact form.

### Server-side security responsibilities

The PHP endpoint—not the JavaScript—must:

- Handle `OPTIONS` preflight and accept `POST` only for submissions.
- Return CORS headers only for the exact production origin, currently `https://joeldom.github.io` (verify the actual page origin before release). CORS is a browser policy, not authentication.
- Require JSON content type and enforce a small request-body limit before decoding.
- Validate allowed submission types, field types, required values, email syntax, and maximum lengths.
- Reject a filled honeypot and evaluate minimum elapsed time as a soft signal.
- Issue and verify a short-lived HMAC-signed form token using a secret stored outside the webroot. The token limits stale or fabricated form timestamps; by itself it does not prove a human is present or prevent every replay.
- Apply a conservative rate limit and return generic errors.
- Use a fixed recipient and controlled sender address from private configuration.
- Escape or safely encode submitted values when composing the email; plain text is the simplest initial format.
- Never expose SMTP credentials, stack traces, filesystem paths, or detailed mail-server errors in JSON responses.
- Avoid logging message contents. Log only minimal operational events if needed.
- Send only after all checks pass, then return JSON confirming the message was accepted for sending. Do not promise final inbox delivery.

A valid CORS origin does not stop scripts or bots from calling the endpoint directly. Server-side validation, token verification, honeypot, timing, and rate limits remain necessary.

### Frontend contract

The existing page stays on GitHub Pages. Its JavaScript requests a short-lived form token from the PHP endpoint, then submits the message with `fetch()`:

1. Fetch a challenge/token from the PHP endpoint.
2. Record when the form is displayed and collect optional coarse interaction signals.
3. On submit, send the form fields, honeypot, elapsed-time value, and token in a JSON POST.
4. Disable the submit button while waiting.
5. Show the branded success state only when PHP returns an affirmative JSON response.
6. Preserve the visitor's entered message and show a retry state on failure.
7. Do not navigate away, reload, or expose a mailto fallback as the primary route.

The pointer/touch/keyboard observations remain optional hints. No visitor must move a mouse to submit.

### Updated implementation sequence

1. **Hosting type confirmed:** Bluehost shared hosting. Next, identify whether the endpoint domain uses the primary `public_html` folder or a separate addon-domain/subdomain document root in cPanel.
2. **Confirm PHP runtime:** check the selected domain's PHP version in Bluehost Portal or cPanel; target a currently supported PHP 8.x release compatible with the rest of the account.
3. **Confirm the email product:** cPanel email versus Professional Email/Titan or another provider. Retrieve the exact SMTP hostname, port, encryption, username, and authentication requirements from the mailbox setup screen.
4. **Create private configuration:** make a private directory outside the document root and store the fixed destination, authenticated sender, SMTP credentials, HMAC secret, and private rate-limit path there.
5. **Install PHPMailer:** use Composer if available, otherwise deploy a verified library release outside the public webroot.
6. **Deploy the PHP endpoint:** place `contact.php` under the chosen domain's public `api/` directory and configure exact-origin CORS.
7. **Connect the GitHub Pages frontend:** use a background fetch flow with loading, success, and failure states.
8. **Test before enabling:** valid submission, invalid email, empty/overlong message, wrong origin, invalid/expired token, honeypot, fast submission, repeated submissions, SMTP failure, mobile, keyboard-only, and screen-reader operation.
9. **Monitor delivery and limits:** verify inbox arrival, spam-folder behavior, Reply-To, SMTP authentication, and Bluehost's outbound limits. Add more controls only if real abuse warrants them.

### Proof of concept: `public_html/api/contact.php`

The following is a reviewable starting example, not a production-ready drop-in. It demonstrates the shape of the PHP endpoint: JSON responses, exact-origin CORS, a signed short-lived token, field validation, a honeypot, a simple file-based rate limit, and PHPMailer SMTP delivery. It assumes a private config file and PHPMailer have already been installed as described above.

The example deliberately does not store messages. It does write short-lived rate-limit metadata under the private directory. It uses a signed timestamp/nonce token; because this first stateless token is not one-time-use, the rate limiter is still important. A later hardening pass can add a small file-backed nonce-consumption store if replay resistance needs to be stronger.

**Private configuration example — `/home/CPANEL_USERNAME/private/contact-config.php`**

Replace every placeholder with values from the actual Bluehost account. Do not commit this file to GitHub.

```php
<?php
return [
    'allowed_origin' => 'https://joeldom.github.io',

    'recipient' => 'YOUR_PRIVATE_INBOX@example.com',
    'from_email' => 'website@example.com',
    'from_name' => 'Website Contact Form',

    // Use the exact hostname shown in Bluehost's mailbox setup screen.
    'smtp_host' => 'mail.YOUR-DOMAIN.example',
    'smtp_port' => 465,
    'smtp_encryption' => 'ssl', // 'ssl' for 465; 'tls' for STARTTLS/587
    'smtp_username' => 'website@example.com',
    'smtp_password' => 'REPLACE_WITH_MAILBOX_PASSWORD',

    // Generate a long random secret; never put it in frontend JavaScript.
    'token_secret' => 'REPLACE_WITH_A_LONG_RANDOM_SECRET',

    // These paths must remain outside the public document root.
    'rate_limit_dir' => '/home/CPANEL_USERNAME/private/contact-rate-limits',
    'phpmailer_autoload' => '/home/CPANEL_USERNAME/private/vendor/autoload.php',
];
```

**Endpoint — `public_html/api/contact.php`**

```php
<?php
declare(strict_types=1);

$config = require '/home/CPANEL_USERNAME/private/contact-config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigin = $config['allowed_origin'];

if ($origin === $allowedOrigin) {
    header('Access-Control-Allow-Origin: ' . $allowedOrigin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}

function respond(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

if ($origin !== $allowedOrigin) {
    respond(403, ['ok' => false, 'error' => 'Request not allowed.']);
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? '';

if ($method === 'GET') {
    // Short-lived server-signed challenge. No database is involved.
    $issued = time();
    $nonce = bin2hex(random_bytes(16));
    $message = $issued . '.' . $nonce;
    $signature = hash_hmac('sha256', $message, $config['token_secret']);

    respond(200, [
        'ok' => true,
        'token' => $message . '.' . $signature,
        'issuedAt' => $issued,
    ]);
}

if ($method !== 'POST') {
    header('Allow: GET, POST, OPTIONS');
    respond(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

$contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
if (!str_starts_with($contentType, 'application/json')) {
    respond(415, ['ok' => false, 'error' => 'Unsupported request format.']);
}

$contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($contentLength < 1 || $contentLength > 20000) {
    respond(413, ['ok' => false, 'error' => 'Request too large.']);
}

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);

if (!is_array($data)) {
    respond(400, ['ok' => false, 'error' => 'Invalid request.']);
}

// Verify the signed token and its short expiry.
$token = (string) ($data['token'] ?? '');
$parts = explode('.', $token);

if (count($parts) !== 3) {
    respond(400, ['ok' => false, 'error' => 'Please refresh the form and try again.']);
}

[$issuedText, $nonce, $signature] = $parts;
$issued = ctype_digit($issuedText) ? (int) $issuedText : 0;
$message = $issuedText . '.' . $nonce;
$expected = hash_hmac('sha256', $message, $config['token_secret']);

if (
    $issued < 1 ||
    abs(time() - $issued) > 900 ||
    !hash_equals($expected, $signature)
) {
    respond(400, ['ok' => false, 'error' => 'Please refresh the form and try again.']);
}

// Honeypot: normal visitors leave this blank.
if (trim((string) ($data['website'] ?? '')) !== '') {
    respond(200, ['ok' => true]); // Quietly discard likely bot submissions.
}

// Timing is a signal, not proof. Do not make it a hard human test.
$elapsed = filter_var($data['elapsedMs'] ?? null, FILTER_VALIDATE_INT);
if ($elapsed === false || $elapsed < 1500) {
    respond(400, ['ok' => false, 'error' => 'Please review the form and try again.']);
}

$type = (string) ($data['submissionType'] ?? 'contact');
$name = trim((string) ($data['name'] ?? ''));
$email = trim((string) ($data['email'] ?? ''));
$subject = trim((string) ($data['subject'] ?? ''));
$messageText = trim((string) ($data['message'] ?? ''));

if (!in_array($type, ['contact', 'issue'], true)) {
    respond(422, ['ok' => false, 'error' => 'Invalid submission type.']);
}

if (
    $name === '' || mb_strlen($name) > 100 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    mb_strlen($email) > 254 ||
    $subject === '' || mb_strlen($subject) > 160 ||
    $messageText === '' || mb_strlen($messageText) > 10000
) {
    respond(422, ['ok' => false, 'error' => 'Please check the form fields.']);
}

// Simple file-based limit: at most 5 submissions per hashed IP per hour.
// Stores timestamps only, not the message or raw IP address.
$rateDir = $config['rate_limit_dir'];
if (!is_dir($rateDir) && !mkdir($rateDir, 0700, true) && !is_dir($rateDir)) {
    respond(503, ['ok' => false, 'error' => 'Submission is temporarily unavailable.']);
}

$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$key = hash_hmac('sha256', $ip, $config['token_secret']);
$rateFile = rtrim($rateDir, '/') . '/' . $key . '.json';
$handle = fopen($rateFile, 'c+');

if ($handle === false || !flock($handle, LOCK_EX)) {
    respond(503, ['ok' => false, 'error' => 'Submission is temporarily unavailable.']);
}

$stored = stream_get_contents($handle);
$times = json_decode($stored ?: '[]', true);
$times = is_array($times) ? $times : [];
$times = array_values(array_filter(
    $times,
    static fn($time) => is_int($time) && $time > time() - 3600
));

if (count($times) >= 5) {
    flock($handle, LOCK_UN);
    fclose($handle);
    respond(429, ['ok' => false, 'error' => 'Please wait before sending another message.']);
}

$times[] = time();
rewind($handle);
ftruncate($handle, 0);
fwrite($handle, json_encode($times));
fflush($handle);
flock($handle, LOCK_UN);
fclose($handle);

// Send through authenticated SMTP using PHPMailer.
require $config['phpmailer_autoload'];

$mail = new PHPMailer\PHPMailer\PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host = $config['smtp_host'];
    $mail->SMTPAuth = true;
    $mail->Username = $config['smtp_username'];
    $mail->Password = $config['smtp_password'];
    $mail->Port = (int) $config['smtp_port'];
    $mail->SMTPSecure = $config['smtp_encryption'];
    $mail->CharSet = 'UTF-8';

    $mail->setFrom($config['from_email'], $config['from_name']);
    $mail->addAddress($config['recipient']);
    $mail->addReplyTo($email, $name);

    $mail->Subject = '[Website ' . strtoupper($type) . '] ' . $subject;
    $mail->Body =
        "Submission type: {$type}\n" .
        "Name: {$name}\n" .
        "Email: {$email}\n\n" .
        "Message:\n{$messageText}\n";

    $mail->isHTML(false);
    $mail->send();

    respond(200, ['ok' => true, 'message' => 'Your message was submitted.']);
} catch (Throwable $error) {
    // Log a generic server-side event if needed; never return SMTP details.
    error_log('Contact form delivery failed.');
    respond(502, ['ok' => false, 'error' => 'Delivery is temporarily unavailable. Please try again later.']);
}
```

The snippet is intentionally a proof of concept, not ready to publish unchanged. Before deployment we must confirm the actual Bluehost account type, PHP version, document root, SMTP product/hostname, PHPMailer installation path, and whether the hosting account permits outbound SMTP from PHP. The example's rate-limit policy and token replay handling also need a deliberate production review.

### Simplified overview — what happens when someone submits a form?

The technical section above is the detailed plan. In plain language, the setup is much simpler:

1. The form stays on the GitHub Pages website, exactly where it is now.
2. When someone clicks Submit, the page sends the information to a PHP file on Bluehost.
3. That PHP file checks that the required information is present and looks reasonable.
4. PHP asks the Bluehost server to send an email to the fixed private inbox.
5. PHP tells the website whether the request was accepted. The page then shows its own success or error message.
6. The message is emailed; we do not need to save it in a database.

Think of the PHP file as a small mailroom: it receives a form, checks the envelope, and forwards it to the one inbox we configure. The visitor never sees the mail server settings and cannot choose the destination address.

**Two separate endpoints are proposed:**

- `send-contact-message.php` — for the existing general Contact page.
- `submit-issue-report.php` — specifically for the issue form on this page.

They are deliberately named differently so they cannot be confused with an existing `contact.php` elsewhere on the website. They can share a private mail-delivery helper later, but they remain separate entry points with different fields and email formatting.

### Simplified proof of concept A — general contact form

**Suggested Bluehost location:**

```text
/home/CPANEL_USERNAME/
  public_html/
    api/
      send-contact-message.php
```

The public endpoint URL would look like:

```text
https://YOUR-DOMAIN.example/api/send-contact-message.php
```

This first example expects a form with these fields: `name`, `email`, `subject`, and `message`, plus an automatically added `sourcePage` value. It uses PHP's basic `mail()` function so the main idea is easy to follow. The destination inbox and sender address are fixed in the PHP file—not supplied by the visitor.

**Reusable across the site:** every contact form instance can POST to this same endpoint. The page supplies its own URL automatically; a form inside a modal records the page containing the modal, not a separate modal URL.

```php
<?php
// send-contact-message.php
// SIMPLE PROOF OF CONCEPT — review only; not ready for production.

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: https://joeldom.github.io');
header('Cache-Control: no-store');

function reply(int $status, array $result): never {
    http_response_code($status);
    echo json_encode($result);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    reply(405, ['ok' => false, 'message' => 'POST requests only.']);
}

$name = trim($_POST['name'] ?? '');
$email = trim($_POST['email'] ?? '');
$subject = trim($_POST['subject'] ?? '');
$message = trim($_POST['message'] ?? '');

// Record the page path that hosted the form. Accept only our GitHub Pages host;
// discard query strings and fragments so visitor-specific URL parameters are not emailed.
$sourcePage = 'Not supplied / invalid';
$sourceParts = parse_url(trim($_POST['sourcePage'] ?? ''));
if (
    is_array($sourceParts) &&
    ($sourceParts['scheme'] ?? '') === 'https' &&
    strtolower($sourceParts['host'] ?? '') === 'joeldom.github.io' &&
    !isset($sourceParts['user']) &&
    !isset($sourceParts['pass'])
) {
    $sourcePage = 'https://joeldom.github.io' . ($sourceParts['path'] ?? '/');
}

if (
    $name === '' ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    $subject === '' ||
    $message === ''
) {
    reply(422, ['ok' => false, 'message' => 'Please complete all fields.']);
}

// These are controlled by the site owner.
// Visitors cannot choose the destination or sender.
$to = 'YOUR_PRIVATE_INBOX@example.com';
$from = 'website@YOUR-DOMAIN.example';

$mailSubject = 'Website contact: ' . str_replace(["\r", "\n"], '', $subject);

$mailBody =
    "A new website contact message was submitted.\n\n" .
    "Name: {$name}\n" .
    "Email: {$email}\n" .
    "Submitted from: {$sourcePage}\n" .
    "Subject: {$subject}\n\n" .
    "Message:\n{$message}\n";

$headers = [
    'From' => $from,
    'Reply-To' => $email,
    'Content-Type' => 'text/plain; charset=UTF-8'
];

$sent = mail($to, $mailSubject, $mailBody, $headers);

if (!$sent) {
    reply(500, ['ok' => false, 'message' => 'The message could not be sent. Please try again later.']);
}

reply(200, ['ok' => true, 'message' => 'Your message was submitted.']);
```

**What to notice:** the visitor fills in four fields; the page automatically adds its own page path; PHP receives them; the email always goes to the same private inbox. The same contact form and endpoint can be reused on any page or inside a modal. Clicking Reply in the inbox replies to the visitor because their address is placed in `Reply-To`.

### Simplified proof of concept B — issue submission

**Suggested Bluehost location:**

```text
/home/CPANEL_USERNAME/
  public_html/
    api/
      submit-issue-report.php
```

The public endpoint URL would look like:

```text
https://YOUR-DOMAIN.example/api/submit-issue-report.php
```

This example follows the actual field names in the current `#issue-intake-form` in `sandbox/issues/index.html`. It does not introduce account sign-in, OAuth, a database, or a public write to `issues.json`. It simply emails the issue details to the private review inbox.

Fields represented below:

- Required: `title`, `description`, `contactMethod`, the matching contact detail, and `replyConsent`.
- Optional: `type`, `location`, `outcome`, other profile links, and non-selected contact details.
- The selected contact channel is one of `x`, `github`, `linkedin`, `email`, `phone`, or `discord`.
- `sourcePage` is added automatically by the page's JavaScript. It records the page path where the form was submitted; it is not a visitor-entered field.

```php
<?php
// submit-issue-report.php
// SIMPLE PROOF OF CONCEPT — review only; not ready for production.

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: https://joeldom.github.io');
header('Cache-Control: no-store');

function reply(int $status, array $result): never {
    http_response_code($status);
    echo json_encode($result);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    reply(405, ['ok' => false, 'message' => 'POST requests only.']);
}

$title = trim($_POST['title'] ?? '');
$type = trim($_POST['type'] ?? 'issue');
$location = trim($_POST['location'] ?? '');
$description = trim($_POST['description'] ?? '');
$outcome = trim($_POST['outcome'] ?? '');
$contactMethod = trim($_POST['contactMethod'] ?? '');

$contactFields = [
    'x' => trim($_POST['xProfile'] ?? ''),
    'github' => trim($_POST['githubProfile'] ?? ''),
    'linkedin' => trim($_POST['linkedinProfile'] ?? ''),
    'email' => trim($_POST['email'] ?? ''),
    'phone' => trim($_POST['phone'] ?? ''),
    'discord' => trim($_POST['discordUsername'] ?? '')
];

$otherProfile = trim($_POST['otherProfile'] ?? '');
$replyConsent = isset($_POST['replyConsent']);

// Record the page path that hosted the form. Accept only our GitHub Pages host;
// discard query strings and fragments so visitor-specific URL parameters are not emailed.
$sourcePage = 'Not supplied / invalid';
$sourceParts = parse_url(trim($_POST['sourcePage'] ?? ''));
if (
    is_array($sourceParts) &&
    ($sourceParts['scheme'] ?? '') === 'https' &&
    strtolower($sourceParts['host'] ?? '') === 'joeldom.github.io' &&
    !isset($sourceParts['user']) &&
    !isset($sourceParts['pass'])
) {
    $sourcePage = 'https://joeldom.github.io' . ($sourceParts['path'] ?? '/');
}

$allowedTypes = ['issue', 'enhancement', 'feature', 'concept', 'experiment'];
$allowedContactMethods = ['x', 'github', 'linkedin', 'email', 'phone', 'discord'];

if (
    $title === '' || mb_strlen($title) > 120 ||
    $description === '' || mb_strlen($description) > 5000 ||
    !in_array($type, $allowedTypes, true) ||
    !in_array($contactMethod, $allowedContactMethods, true) ||
    !$replyConsent
) {
    reply(422, ['ok' => false, 'message' => 'Please check the required issue fields.']);
}

$selectedContact = $contactFields[$contactMethod];

if ($selectedContact === '') {
    reply(422, ['ok' => false, 'message' => 'Please provide the contact detail for your selected channel.']);
}

if ($contactMethod === 'email' && !filter_var($selectedContact, FILTER_VALIDATE_EMAIL)) {
    reply(422, ['ok' => false, 'message' => 'Please enter a valid reply email address.']);
}

if (
    $contactMethod !== 'email' &&
    in_array($contactMethod, ['x', 'github', 'linkedin'], true) &&
    !filter_var($selectedContact, FILTER_VALIDATE_URL)
) {
    reply(422, ['ok' => false, 'message' => 'Please enter a valid profile URL.']);
}

if ($contactMethod === 'phone' && mb_strlen($selectedContact) > 40) {
    reply(422, ['ok' => false, 'message' => 'Please check the phone number.']);
}

if ($contactMethod === 'discord' && mb_strlen($selectedContact) > 64) {
    reply(422, ['ok' => false, 'message' => 'Please check the Discord username.']);
}

// Keep the destination and sender fixed on the server.
$to = 'YOUR_PRIVATE_INBOX@example.com';
$from = 'website@YOUR-DOMAIN.example';

$mailSubject = 'New issue submission: ' . str_replace(["\r", "\n"], '', $title);

$mailBody =
    "A new issue / idea was submitted for review.\n\n" .
    "Title: {$title}\n" .
    "Type: {$type}\n" .
    "Related page / project: {$location}\n" .
    "Submitted from page: {$sourcePage}\n\n" .
    "Description:\n{$description}\n\n" .
    "Desired outcome:\n{$outcome}\n\n" .
    "Preferred contact method: {$contactMethod}\n" .
    "Selected contact detail: {$selectedContact}\n" .
    "X / Twitter: {$contactFields['x']}\n" .
    "GitHub: {$contactFields['github']}\n" .
    "LinkedIn: {$contactFields['linkedin']}\n" .
    "Email: {$contactFields['email']}\n" .
    "Phone: {$contactFields['phone']}\n" .
    "Discord: {$contactFields['discord']}\n" .
    "Other profile: {$otherProfile}\n\n" .
    "Reply consent: yes\n";

$headers = [
    'From' => $from,
    'Content-Type' => 'text/plain; charset=UTF-8'
];

// If the visitor selected email, make replying from the inbox convenient.
// For other channels, their preferred contact detail is included in the message.
if ($contactMethod === 'email') {
    $headers['Reply-To'] = $selectedContact;
}

$sent = mail($to, $mailSubject, $mailBody, $headers);

if (!$sent) {
    reply(500, ['ok' => false, 'message' => 'The issue could not be submitted. Please try again later.']);
}

reply(200, ['ok' => true, 'message' => 'Your issue was submitted for review.']);
```

**What to notice:** the issue endpoint has its own field validation and email layout. It also includes the page path from which the form was submitted, independently of the issue's optional `location` field (which describes the project/page the issue is about). It does not write into the public issue register. The email arrives for private review; a maintainer can decide whether to add an approved item to `issues.json` later.

### Important note about these simplified examples

These two examples use PHP's basic `mail()` function because it makes the first proof of concept easier to understand. It asks the hosting server to send the message. We still need to test whether Bluehost's shared-hosting account allows it and whether messages reliably arrive.

If that basic method is unavailable or unreliable, we can change only the email-sending part to use the authenticated mailbox connection described in the technical section above. The form fields and endpoint names do not need to change. That more reliable mail connection is what the earlier section calls **SMTP**; in plain terms, it means PHP signs in to the mailbox's outgoing mail service before sending.

These simplified examples are intentionally missing production protections such as the signed form token, honeypot, rate limit, strict request-size handling, and complete origin/preflight handling. Do not upload them as live endpoints yet. They are for understanding the flow and reviewing which information each email should contain. The production version will add those protections while keeping the same two clear endpoint names.

### How the GitHub Pages form would call these files

Because the form page and PHP endpoint are on different hosts, the existing JavaScript will send the form fields in the background. For these simplified examples, the request can be sent as URL-encoded form data:

```js
const body = new URLSearchParams(new FormData(form));
body.set("sourcePage", window.location.origin + window.location.pathname);

const response = await fetch(
    "https://YOUR-DOMAIN.example/api/submit-issue-report.php",
    {
        method: "POST",
        body
    }
);

const result = await response.json();
```

Use `send-contact-message.php` for any general contact form instance across the site and `submit-issue-report.php` for issue submissions. Add `sourcePage` to the POST body in either case using `window.location.origin + window.location.pathname`; the endpoint validates the host and strips query strings/fragments before including the path in the email. The live issue form is still a prototype and currently does not send anything; these examples document the intended future connection only.

### Minimal frontend request example

The browser first obtains a token, then submits JSON to the PHP endpoint. This illustrates the contract only; it must be integrated into the existing `issues.js` rather than pasted as a second competing submit handler.

```js
const CONTACT_ENDPOINT = "https://YOUR-DOMAIN.example/api/contact.php";

async function getContactToken() {
  const response = await fetch(CONTACT_ENDPOINT, {
    method: "GET",
    headers: { Accept: "application/json" }
  });

  if (!response.ok) throw new Error("Could not prepare the form.");
  const result = await response.json();
  if (!result.ok || !result.token) throw new Error("Could not prepare the form.");

  return result.token;
}

async function submitContactForm(form) {
  const token = await getContactToken();
  const startedAt = Number(form.dataset.startedAt || Date.now());

  const payload = {
    token,
    sourcePage: window.location.origin + window.location.pathname,
    elapsedMs: Date.now() - startedAt,
    submissionType: form.dataset.submissionType || "contact",
    name: form.elements.name.value,
    email: form.elements.email.value,
    subject: form.elements.subject.value,
    message: form.elements.message.value,
    website: form.elements.website.value
  };

  const response = await fetch(CONTACT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const result = await response.json();

  if (!response.ok || !result.ok) {
    throw new Error(result.error || "Your message could not be submitted.");
  }

  return result;
}
```

The form's `data-started-at` value should be set when the form is rendered/opened, not when the visitor clicks Submit. The token should be refreshed when it expires or after a failed attempt. The frontend's field names must match the actual form controls once we integrate it.

### Bluehost setup walkthrough — what to verify

1. Sign in to Bluehost and identify the hosting plan and the domain that will host the endpoint.
2. Open the domain's settings and confirm its document root. For the primary cPanel domain this is commonly `public_html`; addon domains and subdomains can use another directory.
3. Check the selected PHP version in Bluehost Portal → Websites → Manage Site → Advanced → PHP Version, or cPanel → Software → MultiPHP Manager. Prefer a currently supported PHP 8.x version. Do not change the version for an existing production site until its compatibility is understood.
4. Open the mailbox's **Connect Devices / Set Up Mail Client** details. Confirm whether it is cPanel email or Professional Email/Titan. Copy the exact SMTP hostname, port, encryption, username, and authentication method. Do not assume the generic `mail.yourdomain.com` host applies to every email product.
5. Create the private directory outside the domain's document root. Create the config and rate-limit directories there, and set restrictive permissions.
6. Install PHPMailer outside the public webroot. If SSH/Composer is unavailable, use a verified PHPMailer release and upload its required library files.
7. Create `api/` under the endpoint domain's document root and upload `contact.php`.
8. Test the endpoint with a harmless test message before connecting the public form. Confirm the SMTP sender, inbox arrival, spam placement, and Reply-To.
9. Connect the GitHub Pages form only after the endpoint passes the tests. Keep the endpoint URL in the frontend; keep all secrets in the private PHP config.
10. Test failure handling and rate limits. Remove test messages and temporary diagnostic files; never leave a public `phpinfo()` page or credential test script online.

### Current decision

- **Preferred implementation:** GitHub Pages frontend + Bluehost-hosted PHP endpoint + authenticated SMTP.
- **Database:** not required for v1; do not create one.
- **Message storage:** none; send and discard the request after successful delivery.
- **Abuse-control state:** small private file-based rate-limit metadata only, if needed.
- **Email delivery:** use the actual SMTP service attached to the Bluehost account; verify product-specific settings before coding final configuration.
- **Cloudflare Worker:** retained as an alternative, not the primary recommendation.
- **Hosted form services:** not selected because the required experience must remain branded and in-page.
- **GitHub Actions:** useful for source checks or deployment automation, not as the public request handler.

*This section supersedes the Cloudflare-first recommendation in the earlier decision log. The Cloudflare research remains below as an alternative/fallback reference. No PHP endpoint or SMTP delivery has been deployed by documenting this proof of concept.*


### Bluehost credentials and API access

**We do not need a Bluehost API token for either PHP form endpoint.** The public form sends data to our PHP file; the PHP file sends an email. These are separate credential types:

- **Bluehost/cPanel login:** used by us to manage the hosting account.
- **Mailbox credentials:** the full sending email address and its password. These are needed if we use authenticated SMTP with PHPMailer. They are not needed by the simple PHP `mail()` proof of concept.
- **cPanel API token:** used by an external application to call cPanel management functions. Our form does not call the cPanel API, so do not create one for this project.

#### Find the outgoing email settings

1. Sign in to the [Bluehost Portal](https://www.bluehost.com/my-account).
2. Open **Hosting → My Plans**, then open cPanel.
3. Open **Email Accounts** and create or select a dedicated sending mailbox.
4. Choose **Connect Devices** / **Set Up Mail Client** beside that mailbox.
5. Record the outgoing SMTP server, port, and encryption setting shown there.
6. Use the full mailbox address as the SMTP username. Set its password and verify that you can sign in to webmail.

Bluehost's cPanel email guide currently lists SSL/TLS SMTP on port 465, but follow the values shown for the actual mailbox. Professional Email/Titan and Google Workspace may use different settings.

References:
- [Bluehost: Email application setup and SMTP settings](https://www.bluehost.com/help/article/email-application-setup)
- [Bluehost: Create and manage email accounts](https://www.bluehost.com/help/article/email-account-management)
- [cPanel: Authenticated SMTP for PHP scripts](https://support.cpanel.net/hc/en-us/articles/1500006454042-How-to-configure-an-SMTP-connection-for-PHP-and-other-scripts-and-websites)

#### Where credentials will be stored

The mailbox password must never appear in `index.html`, `issues.js`, a public JSON file, or this GitHub repository. Keep the settings in a private PHP configuration file outside the website's public document root:

```text
/home/CPANEL_USERNAME/
  private/
    contact-config.php       <-- SMTP settings and mailbox password
    vendor/                  <-- PHPMailer library, if used
  public_html/
    api/
      send-contact-message.php
      submit-issue-report.php
```

The actual home directory and document root must be confirmed in cPanel first; addon domains and subdomains may use a different public folder. Each PHP endpoint loads the private config on the server. Restrict file permissions where possible, never print credentials in errors, and change the mailbox password if it is ever exposed.

The private config will contain the SMTP hostname, port, encryption setting, sending mailbox address and password, fixed destination inbox, and allowed website origin. These values stay on Bluehost and are never sent to the browser.

#### If we ever need a cPanel API token

Only create one if we later build a separate tool that needs to automate cPanel account-management tasks:

1. Sign in to Bluehost and open cPanel.
2. Look under **Security → Manage API Tokens**.
3. Create a descriptively named token, using the shortest practical lifetime or scope offered.
4. Copy it when displayed and store it like a password in the private server-side configuration or deployment secret store used by that separate tool.
5. Revoke it from the same cPanel area when it is no longer needed or may have been exposed.

We should **not create this token for the current form POC**. It is not an email credential and the PHP form does not need it.

References:
- [Bluehost: Access cPanel through the Bluehost Portal](https://www.bluehost.com/help/article/cpanel-access)
- [Bluehost: cPanel interface, including Manage API Tokens](https://www.bluehost.com/help/article/bh-style-for-cpanel)
- [cPanel glossary: API token definition](https://docs.cpanel.net/knowledge-base/cpanel-product/cpanel-glossary/)

#### Setup checklist before implementation

- [ ] Confirm the domain's actual document root in cPanel.
- [ ] Confirm whether the account uses cPanel Email, Professional Email/Titan, or another email provider.
- [ ] Choose the dedicated sending mailbox and the fixed inbox that receives submissions.
- [ ] Record the mailbox's SMTP hostname, port, and encryption setting if SMTP is required.
- [ ] Confirm the PHP version selected for the domain.

First, test whether Bluehost's PHP `mail()` function delivers reliably. If it does not, keep the endpoint names and form fields and replace only the sending portion with PHPMailer and the private SMTP settings. The production endpoints must still include the server-side protections documented above; do not upload the simplified POC files unchanged.

## 13. Alternative architecture research — Cloudflare Worker setup and zero-cost feasibility (2026-12-16)

> **Status update (2026-12-16):** This section records the Cloudflare option researched before the Bluehost hosting capability was considered. It is no longer the preferred implementation. The current preferred route is documented in Section 12: GitHub Pages + Bluehost PHP + authenticated SMTP. Keep this Cloudflare walkthrough as an alternative if the Bluehost account cannot run the required PHP/SMTP workflow or if a managed endpoint becomes preferable.


### Cost requirement

**Target: $0 recurring cost, no paid Workers plan, no paid email API, and no database.** The architecture must stay within free allowances and must not silently upgrade to a paid plan.

The current Cloudflare documentation supports a genuinely free low-volume path, with an important condition:

| Component | Free allowance / condition | Assessment |
|---|---|---|
| Cloudflare account | Free account is available | $0 |
| Workers Free | 100,000 Worker requests per day; 10 ms CPU time per invocation; no duration charge | More than enough for a small contact form |
| Cloudflare Email Service on Workers Free | Sending is free **only to verified destination addresses in the Cloudflare account** | Suitable for sending submissions to one verified owner inbox |
| Email Sending domain | Requires a domain onboarded to Cloudflare Email Service and using Cloudflare DNS | Requires a domain we control; the `github.io` hostname is not our own sending domain |
| GitHub repository / Actions | Can store source and run a small deployment workflow within GitHub's applicable free usage allowance | No paid runtime needed; local Wrangler deploy is also possible |
| Database / persistent storage | Not required for a simple email-only contact form | $0 |

**Important conclusion:** A Cloudflare Worker can run for $0 at this scale. Cloudflare Email Service can also send for $0 on the Free plan when the fixed recipient is a verified destination address. This is a viable zero-cost production arrangement **if we have a domain we control and can use Cloudflare DNS for the sending domain**.

The form's visitor is not the email recipient. The visitor submits a message; the Worker sends it to our one fixed, verified inbox. That is exactly the use case that can fit the free-plan verified-destination restriction. We do not need to send email to arbitrary visitors.

If we do not have a custom domain we control, the Cloudflare Email Service path is blocked at the sender-domain setup step. The public GitHub Pages hostname `joeldom.github.io` belongs to GitHub and cannot be onboarded as our sending domain. In that case, do not assume the Worker alone solves free email delivery. We would need either:
- a domain we already own and can put on Cloudflare DNS (domain registration itself may have a cost, so this would not be $0 if we need to buy one); or
- a different free email-sending mechanism, evaluated separately for quotas, CORS, reliability, and branding.

Cloudflare's Paid Workers plan starts at $5/month. It is not required for the verified-recipient-only approach described here. Do not upgrade just to get started.

Official pricing and limits:
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/)
- [Email Service overview and Free-plan restrictions](https://developers.cloudflare.com/email-service/)
- [Verified destination addresses](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)

### Before creating anything: confirm the domain situation

This is the one decision that affects whether the all-Cloudflare path can be truly free.

- If we already own a domain and are comfortable moving its authoritative DNS to Cloudflare, use Cloudflare Email Service.
- If the domain is already on Cloudflare DNS, the setup is simpler: onboard it for Email Sending and verify the inbox.
- If the site only uses `joeldom.github.io` and we do not own a separate domain, the Worker itself can still be free, but Cloudflare Email Service cannot send from the GitHub-owned hostname. Pause before building around that sender.
- Moving DNS hosting to Cloudflare does not mean moving the website. GitHub Pages can continue serving the site; its DNS records can be recreated in Cloudflare. Take care not to disturb existing records, especially the GitHub Pages A/AAAA/CNAME records and any mail records.

### Step-by-step: create the Cloudflare account and Worker

The initial deployment can be done from a local computer using Wrangler. This avoids creating an API token at all for the first deploy.

**Step 1 — Create or sign in to Cloudflare**
1. Open [Cloudflare sign-up](https://dash.cloudflare.com/sign-up) or [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Create a free account or sign in.
3. Do not select a paid Workers plan or add paid products for this prototype.
4. If you have a domain you own, add it to Cloudflare only after checking its current DNS records and registrar setup. Cloudflare will guide you through nameserver changes if you choose to make Cloudflare authoritative DNS.

**Step 2 — Create the Worker**
1. In the dashboard, open **Workers & Pages** (or **Compute > Workers & Pages**, depending on the current navigation).
2. Choose **Create** / **Create application**, then **Create Worker**.
3. Give it a clear name, for example `joeldom-contact-intake`.
4. Deploy the starter Worker. Cloudflare assigns a `workers.dev` URL, for example `https://joeldom-contact-intake.<account-subdomain>.workers.dev`.
5. Keep this endpoint separate from the GitHub Pages site. The form will call it with JavaScript; the visitor will not navigate to it.

The exact dashboard labels may change, but the result we need is one deployed Worker with a public HTTPS endpoint.

**Step 3 — Find the account ID**
1. Open the Cloudflare dashboard.
2. Select the account that owns the Worker.
3. Find **Account ID** in the account overview or Workers & Pages settings.
4. Save it privately if you plan to configure GitHub Actions deployment. It is not an email credential, but it is configuration for deployment.

**Step 4 — Decide how to deploy code**
There are two valid workflows:

- **Local Wrangler deployment (simplest first pass):** install Node.js, install Wrangler, run `npx wrangler login`, and authorize the browser login. Then run `npx wrangler deploy` from the Worker project folder. Wrangler uses the interactive Cloudflare login; no manually created API token is required.
- **GitHub Actions deployment (optional automation):** create a narrowly scoped Cloudflare API token and save it in GitHub repository Actions secrets. This is for deployment only. It is not used by the public contact form and must never appear in frontend code.

For a first implementation, local Wrangler deployment is less setup. Once the Worker is stable, automate deployment if desired.

Official guides:
- [Create your first Worker](https://developers.cloudflare.com/workers/get-started/guide/)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/)
- [Wrangler authentication](https://developers.cloudflare.com/workers/wrangler/commands/#login)
- [Cloudflare Workers GitHub Actions deployment](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)

### Step-by-step: set up free outbound email

This section assumes we have a domain we control and can use with Cloudflare DNS.

**Step 5 — Add the domain to Cloudflare DNS**
1. In the Cloudflare dashboard, choose **Add a site** and enter the domain we own (not `joeldom.github.io`).
2. Choose the Free plan if prompted.
3. Review the DNS records Cloudflare imports.
4. At the domain registrar, change the domain's authoritative nameservers to the pair Cloudflare provides, if we decide to move DNS hosting.
5. Wait for Cloudflare to confirm the zone is active.
6. Recreate/verify the records needed by GitHub Pages and any existing services before relying on the domain. The website does not need to move off GitHub Pages.

Do not change nameservers casually. First inventory existing A, AAAA, CNAME, MX, TXT, and verification records. If the domain currently handles email, preserve its existing mail-provider records.

**Step 6 — Onboard the domain for Email Sending**
1. In the Cloudflare dashboard, open **Compute > Email Service > Email Sending**.
2. Select **Onboard Domain**.
3. Choose the domain now active in the Cloudflare account.
4. Review the suggested DNS records. Cloudflare uses records for bounce handling and sender authentication, including SPF and DKIM, and may add a DMARC record if one is not already present.
5. Confirm onboarding and wait for the domain to become ready.
6. Do not delete or overwrite existing mail authentication records without understanding their purpose. If another provider already sends mail for the domain, SPF and DMARC need to be coordinated rather than duplicated.

**Step 7 — Verify the destination inbox**
1. Open **Compute > Email Service > Email Routing > Destination Addresses**.
2. Add the inbox where contact messages should arrive.
3. Open the verification email Cloudflare sends to that inbox and complete verification.
4. Confirm the address appears as verified.
5. Use that exact address as the fixed recipient in the Worker configuration.

On the Workers Free plan, this verified destination address is the allowed recipient. This fits the contact form because all submissions go to our inbox; visitors' email addresses are used only as the reply-to address.

**Step 8 — Configure the Worker email binding**
The Worker needs an Email Sending binding in its Wrangler configuration. The binding name can be `EMAIL`. The Worker code then calls `env.EMAIL.send(...)` with:
- `to`: our fixed verified inbox;
- `from`: a sender address on the onboarded domain;
- `replyTo`: the validated visitor email address;
- `subject` and `text`: controlled subject and plain-text message content.

The recipient must not be taken from the visitor's request. Restrict the binding to the intended sender and destination if supported by the current configuration schema.

Official setup:
- [Send your first email](https://developers.cloudflare.com/email-service/get-started/send-emails/)
- [Email Sending Workers API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/)
- [Email Service limits and pricing](https://developers.cloudflare.com/email-service/platform/pricing/)

### Step-by-step: connect the existing GitHub Pages form

**Step 9 — Add the Worker endpoint to the existing frontend**
1. Keep `index.html`, `issues.css`, and `issues.js` on GitHub Pages.
2. Add a single configuration value for the deployed Worker URL in the frontend script.
3. On submit, prevent the normal browser form navigation.
4. Send the form data to the Worker with `fetch()` using HTTPS.
5. Show a loading state while the request is pending.
6. On a confirmed success response, show the site's own branded success message and clear the fields.
7. On an error, preserve the entered message and show a retry message.
8. Configure the Worker to allow requests from the exact production origin, currently `https://joeldom.github.io`. Since the project is served under a path, the browser Origin header is the origin only, not the `/redesign/sandbox/issues/` path.

The Worker must return the appropriate CORS headers for the production origin and handle the browser's OPTIONS preflight if the request triggers one. CORS is a browser access policy, not authentication or bot protection; validate and rate-limit on the server regardless.

**Step 10 — Test before public release**
- Valid submission reaches the verified inbox.
- Replying to the message targets the visitor's validated `Reply-To` address.
- Empty/invalid/overlong submissions are rejected.
- The honeypot causes rejection or quiet discard.
- An unexpected origin is not granted CORS access.
- Repeated submissions are rate-limited.
- Provider failure returns a generic error without losing the visitor's message.
- Keyboard-only and screen-reader users can submit successfully.
- The page never redirects away from the site.

### Optional: create a GitHub Actions deployment token

This is optional. It does not make the Worker free or paid; it only automates deployments.

1. In Cloudflare, open **My Profile / Account API Tokens**.
2. Create a token using the **Edit Cloudflare Workers** template, or a custom token with the minimum Worker deployment permissions required by Wrangler.
3. Scope it to the one Cloudflare account that owns this Worker. Do not grant access to unrelated accounts or zones.
4. Copy the token once and store it in GitHub repository **Settings > Secrets and variables > Actions** as `CLOUDFLARE_API_TOKEN`.
5. Add the account ID as `CLOUDFLARE_ACCOUNT_ID`.
6. Add a workflow that runs Wrangler deploy from the Worker directory when the relevant files change.
7. Never commit the token, put it in `wrangler.toml`, or expose it to browser JavaScript.
8. Rotate/revoke it if it is ever exposed.

Cloudflare's official guide describes the token and account ID setup: [Deploy Workers with GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).

### If there is no custom domain: a possible $0 fallback to evaluate

Google Apps Script can publish a `doPost(e)` web app that executes as the owner and sends email using the owner's Google account. Google's current published quota for consumer accounts is 100 email recipients per day; quotas can change and executions stop when limits are exceeded.

This may avoid the custom-domain requirement and can be $0 within the consumer account quota, but it is not as clean as the Worker route:
- It introduces a Google-hosted endpoint and Google authorization/deployment settings.
- The public web app must be carefully validated because it executes with the owner's authority.
- Cross-origin browser requests and readable success/error responses need a real prototype; Apps Script Content Service redirects and browser CORS behavior can complicate a seamless `fetch()` integration.
- It is not self-hosted, and it ties email sending to the owner's Google account and quotas.

Do not choose it without testing the actual cross-origin form flow. It is a fallback worth comparing only if we do not have a domain that can be used with Cloudflare Email Service.

References:
- [Google Apps Script web apps](https://developers.google.com/apps-script/guides/web)
- [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)

### Current decision and open prerequisite

- **Worker runtime:** suitable for $0 at our expected volume on the Free plan.
- **Email delivery:** can also be $0 when sending only to our verified destination inbox.
- **Domain prerequisite:** Cloudflare Email Service requires a domain we control and Cloudflare DNS. The GitHub Pages hostname alone is not sufficient.
- **No paid plan:** do not upgrade to Workers Paid for this design.
- **No external form service:** keep the user-facing form entirely branded and in-page.
- **No GitHub Action runtime:** Actions are optional deployment automation only.
- **No OAuth/database/CAPTCHA in v1:** keep the endpoint narrowly focused on sending contact messages.

**Before implementation, confirm whether we have a custom domain we own and whether its DNS can be managed by Cloudflare.** If yes, the all-Cloudflare verified-inbox approach is the preferred zero-cost route. If not, compare the Apps Script fallback before committing to the Worker/email architecture.

*Pricing and quotas are based on Cloudflare and Google documentation reviewed on 2026-12-16. Recheck before deployment because free-plan restrictions, quotas, and product availability can change.*

## 14. Discord agent relay — repository activity and multi-agent coordination

**Status: planned enhancement; not part of the Issues form v1.**

Add a dedicated Discord application/bot as a shared notification and coordination point for repository-aware agents. The goal is to make repository activity visible in a place that multiple authorized agents can observe, rather than making GPT the only place where changes are summarized, reviewed, or fed back. Discord becomes a shared relay and notification surface—not the source of truth for the repository.

### Intended behavior

When an authorized agent or maintainer pushes changes to a connected repository, the relay posts a concise, structured update to a designated Discord channel. Other authorized agents with access to that channel can read the event, inspect linked commits or pull requests, and contribute follow-up observations through the agreed agent workflow.

The relay should support event types such as:

- **Push / commit:** repository, branch, actor, commit message(s), short SHA, changed-file summary, and compare/commit links.
- **Pull request:** opened, updated, review requested, approved, merged, or closed.
- **Deployment / release:** started, succeeded, failed, or published, with the relevant workflow or release link.
- **Issue / project updates:** issue created, status changed, labels changed, or an approved item published.
- **Agent activity:** a clearly identified agent reports a completed task, proposed change, blocker, test result, or request for review.

Each message should identify the repository, branch, actor/agent, event type, timestamp, and source URL. Prefer compact summaries with links to GitHub as the canonical record; avoid dumping full diffs or sensitive file contents into Discord.

### Proposed flow

```text
GitHub repository events (push / PR / release / workflow)
             |
             v
GitHub Actions or signed GitHub webhook
             |
             v
Small relay endpoint / notification adapter
             |
             v
Discord bot or channel webhook
             |
             +--> #repo-activity (readable event log)
             +--> #agent-coordination (agent reports / handoffs)
             +--> #alerts (failures and actionable notifications)
                         |
                         v
          Other authorized agents observe / respond
                         |
                         v
          GitHub remains the source of truth
```

### Build it in stages

**Stage 1 — outbound repository echo (smallest useful version)**

- Create a dedicated Discord application and bot identity for the project.
- Create a private, purpose-specific channel (or channels) for repository activity.
- Configure GitHub Actions or a signed GitHub webhook to send push, pull-request, release, and workflow notifications to a Discord webhook/bot endpoint.
- Store the Discord webhook URL or bot token only in GitHub Actions secrets or server-side environment configuration. Never commit it or place it in browser JavaScript, public JSON, or issue-form markup.
- Format messages consistently and include direct GitHub links. Filter noisy events and avoid posting every individual file diff.
- Add delivery-failure logging and a way to detect duplicate webhook deliveries.

**Stage 2 — agent-readable relay**

- Give approved agents access to the relevant Discord channel through their own authorized Discord integration. Do not share one human user's Discord login or bot token among agents.
- Define a small, documented message contract so agents can recognize events and report status consistently (for example: `event_type`, `repository`, `ref`, `actor`, `summary`, `url`, `timestamp`, and `correlation_id`).
- Separate machine-readable event metadata from the human-readable message. Keep the message useful to people while making the event easy for an agent adapter to parse.
- Let agents post completion reports, review notes, blockers, and requested follow-ups into a designated coordination channel.
- Maintain source attribution: every message must say which human, agent, workflow, or system generated it.

**Stage 3 — controlled two-way agent interaction**

- Add a Discord bot interaction endpoint for slash commands or explicitly addressed requests, if agent workflows require it.
- Verify Discord interaction signatures and enforce an allowlist of users, roles, channels, and permitted commands.
- Route requests through a separate agent adapter/orchestrator. Discord is the transport and shared context surface; it should not silently grant every connected agent repository write access.
- Start with read-only capabilities (status, recent changes, compare links, deployment state). Require explicit approval for consequential actions such as pushing commits, merging pull requests, changing settings, or publishing content.
- Log requests, agent responses, approvals, failures, and resulting GitHub URLs so the coordination trail is auditable.

### Security and operating boundaries

- Use a dedicated bot identity with only the Discord permissions it needs. Do not use a personal account as an automated bot.
- Keep Discord OAuth for visitor identity (Section 8) separate from bot authentication and agent-to-agent access.
- Never expose bot tokens, webhook URLs, GitHub credentials, or agent secrets in the public site or repository.
- Validate GitHub webhook signatures, reject unexpected event types, and handle retries idempotently.
- Treat Discord messages as untrusted input. An agent must not execute arbitrary instructions, shell commands, or repository changes merely because a message appears in a channel.
- Use channel and role allowlists, rate limits, message-size limits, and clear command boundaries.
- Do not post private issue submissions, contact messages, personal data, credentials, or unpublished sensitive diffs into public or broadly accessible channels.
- Keep GitHub as the canonical record for code and review history; Discord is the notification, handoff, and collaboration layer.

### Hosting fit and implementation note

The selected Bluehost shared-hosting PHP setup is for the contact and issue email pipeline. It should not be assumed to host a continuously running Discord gateway bot. The first outbound-only relay can be implemented with GitHub Actions and a Discord webhook, which avoids needing a persistent process. If we later need slash commands, live message listening, or an always-on agent coordinator, choose a suitable runtime for the bot/adapter; a signed HTTPS interaction endpoint may be possible on ordinary PHP hosting, but a full gateway-connected bot generally needs a persistent runtime.

**Relationship to the Issues feature:** Discord sign-in is an optional way for a visitor to attach a verified Discord identity to an issue. The Discord agent relay is a separate maintainer/agent feature for repository events and coordination. Neither is required for the initial PHP form submission flow.



---

## Contact page audit cross-reference — 2026-12-24

The Contact workstream has now been reviewed against this implementation plan. The live Contact page is being versioned under `/contact`:

- `/contact/` is the restored V1 baseline and original visual/form reference.
- `/contact/v2/` is the V2 markup experiment, built on the V1 parallax, gradient, layout, and Coma field styles.
- `/contact/v3/` is an exploratory contact + expandable report concept.
- `/contact/contact.php` is a repository-side PHP working draft only; GitHub Pages will not execute it.

The previous Contact form used FormSubmit. That third-party hosted form relay is not the intended implementation because it can take visitors through an external confirmation/redirect experience. V2/V3 no longer point at FormSubmit; their submit controls are disabled until the first-party endpoint is deployed.

The existing backend decision remains Bluehost PHP + PHPMailer over authenticated SMTP, returning JSON so the visitor stays on the original page. No database or public message archive is planned. Keep secrets and PHPMailer outside the public webroot. The detailed architecture and proof-of-concept remain in Sections 11–12 above; the Contact-local copy is maintained alongside the Contact UI for focused iteration.

The actual Issues stylesheet is `sandbox/issues/issues.css`. It is now commented out in Contact V2 because its broad heading and label selectors can leak into unrelated pages. V2 does not load the separate Contact stylesheet either; it deliberately tests the original V1 shared style stack without either extra layer.

The Coma field source `greybox/sass/_coma__form.scss` is legacy SCSS from the earlier Sass workflow. It is catalogued as a reference only. No field-system rewrite is part of the current Contact inventory; if a small rule is needed later, translate the relevant SCSS into CSS without reviving the old build pipeline.

**Open architecture question:** earlier planning describes separate Contact and Issue endpoints with shared backend helpers, while the more developed Section 12 `contact.php` example accepts a `submissionType`. Resolve whether the public routes remain separate or converge on one typed endpoint before frontend integration. In either case, issue reports retain their own fields and human triage and must never write directly to approved `issues.json`.


### Contact route correction — 2026-12-24

The V1 page has been moved back to the base route at `/contact/`; the temporary `/contact/v1/` location has been removed. The original relative stylesheet references therefore resolve from their original directory again. V2 is kept at `/contact/v2/` and is now built from the V1 page shell and field classes. The Issues stylesheet is commented out in V2, not loaded. The Sandbox index provides separate V1, V2, and V3 links for comparison.
