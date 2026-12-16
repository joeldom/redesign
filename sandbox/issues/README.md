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

The preferred direction is a **purpose-built Cloudflare Worker + email delivery**, with the existing GitHub Pages frontend retained. Formspree is no longer the preferred implementation because its hosted form flow does not provide the fully branded, in-page submission experience wanted for this project.

Keep the first release small: one endpoint, server-side validation, a honeypot, conservative rate limiting, and a private email destination. Add Turnstile only if observed spam justifies it. Firebase remains a valid alternative, but it is not inherently lighter for this one-form use case. Keep mouse/pointer activity as an optional, privacy-conscious signal alongside keyboard and touch interaction—not a gate that a visitor must pass.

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

For this project, the preferred first release is a **purpose-built Cloudflare Worker + email delivery**, called by the existing GitHub Pages form using a background POST request. Keep the frontend and backend source in the GitHub repository, deploy the Worker through GitHub Actions or Cloudflare's Git integration, and keep credentials in server-side secrets.

Formspree and similar hosted form services remain useful reference points or quick prototypes, but are not the selected direction because their hosted processing flow does not meet the desired fully branded, in-page experience. Do not introduce Firebase unless Firebase Auth / Firestore becomes part of the wider architecture; it is sound, but more machinery than this anonymous email-only form needs.

The account-selection and provider-messaging roadmap is deferred. The current contact use case does not need OAuth, profile retrieval, or sending messages through social platforms. Revisit those capabilities only if a later issue-intake requirement makes them genuinely useful.


---

## 12. Decision log — branded, self-owned email intake (2026-12-16)

### User feedback and product requirement

**Formspree is not an acceptable final implementation for this page.** The concern is not simply the service's capabilities or cost: the hosted submission experience redirects the visitor to an external page that we cannot brand and control to the standard expected by the site.

The form should remain visually and behaviorally part of the existing site. Submitting must happen in the background; the visitor should remain on the page and receive a locally rendered success or error state. No hosted confirmation page, third-party form branding, or forced navigation should be part of the normal flow.

The scope is now intentionally narrower than the earlier account-identity exploration:

- The immediate requirement is **send a message to an email inbox**.
- No account picker, OAuth, provider profile lookup, social messaging, phone verification, or user account is needed for this first version.
- A single shared endpoint can later support both issue reports and general contact messages, but the first delivery milestone should not require a database or public repository write access.
- Keep the page's existing HTML/CSS/JavaScript approach. No framework migration is required.

### Preferred architecture

**GitHub Pages frontend + purpose-built Cloudflare Worker endpoint + email delivery.**

```text
Existing GitHub Pages contact / issue form
        |
        | background HTTPS POST (fetch)
        v
Purpose-built Cloudflare Worker
        |
        +-- validate request method, origin, content type and body size
        +-- validate/normalize fields and enforce required lengths
        +-- honeypot + conservative timing check
        +-- rate limit / duplicate protection
        +-- build a fixed-destination email
        |
        v
Email delivery (Cloudflare Email Service or an external transactional API)
        |
        v
Private inbox
        |
        v
In-page success / retry message (Worker response)
```

The visitor never leaves the site. The frontend owns the form layout, labels, loading state, confirmation copy, and error presentation. The Worker owns all trusted validation, abuse controls, destination routing, and secrets.

This is self-owned application code on managed serverless infrastructure, not self-hosted hardware. It avoids operating a full server while still letting us define exactly what the endpoint accepts and does.

### Why GitHub Actions should deploy the endpoint, not receive public submissions

GitHub Pages is static hosting: it serves files but does not execute backend code when a visitor submits a form. GitHub Actions is a CI/CD and automation runner, not a persistent public HTTP application server.

Using an Action as the live form handler would require a visitor-facing trigger and an authenticated route into GitHub. The workflow-dispatch API requires authorization; placing a repository or workflow token in public browser code would expose credentials and potentially grant write access. Building a proxy around that flow would add another service and more complexity, while still using Actions for a job it was not designed to handle.

**Use GitHub Actions for deployment and maintenance automation instead.** It can run tests and deploy the Worker after a commit. Keep the Cloudflare API token and account configuration in GitHub Actions secrets if deploying from CI. Alternatively, connect the repository to Cloudflare's Git integration / Workers Builds so Cloudflare deploys from Git changes. Neither approach makes Actions the runtime endpoint.

References:
- [GitHub Pages: what Pages can publish](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) — static site hosting.
- [GitHub REST API: create a workflow dispatch event](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event) — authenticated workflow trigger.
- [Cloudflare Workers: deploy with GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) — use Actions as CI/CD for Worker deployment.
- [Cloudflare Workers Builds / Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/) — connect source control to Worker builds and deployments.

### Why a Worker is the best fit for this specific scope

- A Worker is an actual HTTPS request handler, so the browser can POST to it directly.
- It is small: one route can validate a contact payload, send an email, and return JSON.
- It keeps the static GitHub Pages site intact; the frontend does not need to move to Cloudflare Pages.
- It keeps server-side secrets and the fixed recipient address out of public JavaScript.
- It can later add a second route or submission type for issue intake without changing the basic model.
- It can integrate with Turnstile later, but no CAPTCHA or account system is required at launch.
- GitHub remains the source of truth for the code; deployment can be automated from the repository.

A separate VPS or self-managed server would offer more infrastructure control, but it introduces patching, uptime, runtime management, firewalling, monitoring, and mail-deliverability responsibilities. That is not justified for a small contact endpoint. Netlify/Vercel functions are technically viable but introduce another platform and do not provide a compelling advantage over a Worker for this requirement.

### Email delivery findings

There are two reasonable implementations behind the Worker:

**Option A — Cloudflare Email Service**

Cloudflare supports outbound transactional email from Workers through a native binding, as well as REST API and SMTP options. Current documentation says the sending domain must be onboarded using Cloudflare DNS. On the Workers Free plan, outbound email is limited to verified destination addresses in the account; sending to arbitrary recipients requires the Workers Paid plan. Verified destination sends are free. This makes it useful for development and testing to a verified inbox, and potentially a simple production route if the plan and recipient requirements fit.

This is a recent change: Email Sending became available on the Workers Free plan for verified destination addresses on November 24, 2026. Confirm current plan limits, daily/monthly quotas, sender-domain setup, and deliverability requirements when implementing; these details can change.

References:
- [Cloudflare Email Service overview and plan availability](https://developers.cloudflare.com/email-service/)
- [Send email from a Worker](https://developers.cloudflare.com/email-service/get-started/send-emails/)
- [Cloudflare Email Service changelog — November 24, 2026](https://developers.cloudflare.com/email-service/platform/changelog/)
- [Destination addresses and verified-recipient restrictions](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)

**Option B — Worker + external transactional email API**

The Worker calls an email provider's API using a server-side secret. The provider handles the mail transport and delivery infrastructure; our Worker still owns the endpoint, validation, content, routing, and response.

This may be preferable if the domain's DNS is not managed by Cloudflare, if Cloudflare Email Service plan restrictions do not fit, or if we want a provider with the delivery features and reporting we prefer. It is one external dependency, but it does not impose an externally branded form experience. The provider is only used behind the scenes for email transport.

Do not build or operate a custom SMTP server for this project. Mail deliverability depends on sender reputation, SPF/DKIM/DMARC configuration, bounce handling, abuse monitoring, and ongoing operations. A transactional delivery service is a sensible boundary: own the application workflow, outsource the specialized mail transport.

### Initial endpoint contract

Keep the request intentionally small and provider-neutral. A first contact submission can contain:

- `submissionType`: `contact` or `issue` (if both entry points use the endpoint).
- `name`: optional or required according to the final form design.
- `email`: reply address.
- `subject`: short subject/category.
- `message`: message body.
- `website`: honeypot field, expected to remain empty.
- A server-issued challenge token or form timestamp only if implemented; do not treat a browser-generated random value as a security check.

The server must enforce:
- POST only; expected content type; strict request-body size limit.
- Allowed origin/host policy for the production site (as a useful cross-site abuse control, not as authentication).
- Field types, required fields, maximum lengths, and email normalization/validation.
- A fixed server-side recipient; never let the visitor choose an arbitrary `to` address.
- A controlled sender address on the configured domain; use the visitor's validated email as `Reply-To`, not as the message's `From`.
- Honeypot rejection or quiet discard, conservative minimum-time/risk signals, and rate limits.
- Safe plain-text email composition initially; escape any HTML if an HTML alternative is later added.
- Generic client-facing error messages; detailed provider errors and secrets must not be returned to the browser.
- No unnecessary message-body logging or persistent storage.

The endpoint should return a small JSON response such as `{ "ok": true }` or a generic error with an appropriate HTTP status. The frontend should display the success message only after the endpoint confirms the email was accepted for sending. A provider acceptance response is not a guarantee of final inbox delivery, so the UI should say the message was submitted for delivery rather than promise inbox arrival.

### Lightweight implementation footprint

Keep the Worker project isolated beside the existing page:

```text
sandbox/
  issues/
    index.html
    issues.css
    issues.js
    README.md
    worker/
      src/
        index.js
      wrangler.toml
      README.md
```

This is a proposed layout, not a claim that these files have been created. The Worker can remain a single small handler with a configuration file and a short deployment workflow. Use environment bindings/secrets for the recipient, email provider credentials, and any Turnstile secret. Public site keys may appear in the frontend; private keys may not.

### Revised implementation sequence

1. **Confirm email delivery route:** check whether the domain's DNS is already on Cloudflare and whether the Free-plan verified-recipient restriction is suitable for initial testing. Otherwise select an external transactional email API.
2. **Build the Worker:** one POST endpoint, strict server-side validation, fixed recipient, plain-text email, and safe generic responses.
3. **Connect the existing form:** use `fetch()` to POST in the background; add loading, success, and failure states in the existing page styling. Do not redirect or reload on success.
4. **Add baseline abuse controls:** honeypot, conservative timing signal, origin checks, payload limits, and rate limiting. Do not make mouse movement mandatory.
5. **Deploy from GitHub:** use GitHub Actions with a narrowly scoped Cloudflare API token stored as a repository secret, or Cloudflare's Git-connected Worker deployment. Actions deploy the code; the Worker receives live form submissions.
6. **Test before enabling:** valid contact, invalid email, empty message, overlong payload, honeypot-filled request, repeated requests, provider failure, mobile, keyboard-only, and screen-reader behavior.
7. **Observe before escalating:** add Turnstile only if actual spam levels warrant it. Keep OAuth and identity features out of scope unless a real requirement emerges.

### Decision summary

- **Selected direction:** GitHub Pages + custom Cloudflare Worker + email delivery.
- **Not selected:** Formspree as the final contact form because the external redirect/hosted confirmation experience is not sufficiently brandable or controllable.
- **Not selected:** GitHub Actions as the live form endpoint because it is a workflow runner, not a public request-serving backend; use it for deployment instead.
- **Not needed for v1:** Firebase, database, OAuth, social account selection, provider DMs, phone OTP, custom SMTP server, or CAPTCHA.
- **Open implementation choice:** Cloudflare Email Service versus an external transactional email API. Decide based on DNS ownership, recipient restrictions, plan limits, cost, and delivery requirements.
- **UX requirement:** submission stays on the current page and uses the site's own success/error states; no external redirect.

*This section records the current decision and research findings. It supersedes earlier recommendations in this document that named Formspree as the preferred first implementation. Revisit provider limits and pricing at implementation time, since platform terms and capabilities can change.*


---

## 13. Cloudflare Worker setup walkthrough and zero-cost feasibility (2026-12-16)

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
