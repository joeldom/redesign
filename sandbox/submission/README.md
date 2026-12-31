# Submission

> A shared foundation for receiving messages, inquiries, feedback, and opportunities.

**Status:** Early concept / POC planning  
**Type:** Project / experiment  
**Live page:** https://joeldom.github.io/redesign/sandbox/submission/  
**Repository:** https://github.com/joeldom/redesign/tree/gh-pages/sandbox/submission/

## Overview

Submission explores a reusable message and inquiry workflow that can support Contact, Issue Reporting, and broader engagement experiences.

The goal is not to build a CRM or a new messaging platform. It is to establish a consistent submission model and shared processing functions while allowing each experience to define its own purpose and fields.

## Current direction

Start with a message-first proof of concept:

- Structured fields and freeform messages.
- Sender name, organization, and role where relevant.
- Multiple communication methods and one preferred response method.
- A distinction between provided and verified contact methods.
- External URLs and references.
- Automatically captured originating page and submission context.

Defer file uploads, OAuth/account connections, persistent storage, and conversation management.

## Initial architecture

```text
Submission experience
        |
        v
Submission-specific endpoint
        |
        v
Shared processing functions
  - request validation
  - sanitization
  - anti-bot checks
  - rate limiting
  - payload normalization
  - message formatting
        |
        v
Authenticated SMTP delivery
        |
        v
Private inbox
```

The initial hosting constraint is GitHub Pages for the frontend and Bluehost shared-hosting PHP for server-side processing. No database or persistent message store is required for the POC.

Keep submission-specific endpoints separate at first. Extract common functions from Contact and Issues only after auditing their existing implementations and identifying safe reuse boundaries.

## Submission model

| Area | Initial handling |
|---|---|
| Submission | Type, category, timestamp |
| Sender | Name, organization, role |
| Communication | Multiple methods, preferred method, verification state |
| Content | Subject and message |
| References | External URLs and resource links |
| Context | Originating page and related URL |
| Attachments | Deferred |
| Account connections | Deferred |

A message, a URL reference, and a file attachment are separate data types. A provided communication method is not automatically verified; a preferred method is a response preference, not proof of ownership.

## Scope

### In scope

- Audit the existing Contact and Issues implementations.
- Identify reusable PHP processing and delivery functions.
- Define a normalized submission envelope.
- Build a message-first POC.
- Preserve existing anti-bot and rate-limiting protections.
- Capture originating-page context.
- Deliver submissions through the existing private email workflow.

### Deferred

- File uploads and attachment storage.
- OAuth and connected-account verification.
- Persistent submission records.
- Conversation history and CRM functionality.
- Advanced routing and notification workflows.

## Work items

- [ ] Audit Contact and Issues PHP implementations.
- [ ] Inventory reusable validation, anti-bot, context, and mail-delivery functions.
- [ ] Define the shared submission envelope.
- [ ] Define communication-method and verification fields.
- [ ] Build the message-first POC.
- [ ] Document attachment requirements and limits for a later phase.
- [ ] Evaluate optional account authorization after the POC.

## Open questions

- Which existing functions can be shared without destabilizing Contact or Issues?
- Should the common payload use one communication-method schema across all submission types?
- What file types, size limits, storage, and security controls would be required if uploads are introduced?
- Should routing be determined by submission category, destination, or both?
- How should follow-up conversations be handled without turning the project into a CRM?

## References

- [Contact experience](https://joeldom.github.io/redesign/contact/)
- [Issues & Work](https://joeldom.github.io/redesign/sandbox/issues/)
- [Sandbox README](https://github.com/joeldom/redesign/blob/gh-pages/sandbox/README.md)
- [Sandbox AGENTS](https://github.com/joeldom/redesign/blob/gh-pages/sandbox/AGENTS.md)

## Changelog

### 2026-12-31
- Created the Submission project directory and initial project page.
- Established a message-first POC direction.
- Deferred attachments, account connections, persistent storage, and conversation management.
