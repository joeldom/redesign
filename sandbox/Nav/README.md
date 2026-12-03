# NAV DEEPDIVE

## Goal

A dedicated, isolated sandbox for understanding, preserving, debugging, and eventually modularizing the site's legacy navigation system. This is a working fork of the navbar example from [`sandbox/index.html`](../index.html), retained as a baseline before any structural rewrite.

The first objective is not to modernize the navbar. It is to establish exactly which parts make it work, which styles are essential, which scripts are coupled to unrelated page features, and which dependencies can be removed safely. Keep a known-good reference while testing smaller implementations.

## What is being tested

- The fixed desktop navigation and responsive/mobile navigation toggle.
- The Work, Ideas, and Info dropdowns.
- The custom menuAim hover behavior on wider screens.
- Touch behavior and the two-step mobile dropdown navigation.
- The navbar's `in` state, responsive-collapse height, and menu-toggle behavior.
- The brand link as a top-level parent destination versus a child-page **← Go Back** link.
- CSS isolation: Bootstrap-era structural styles versus site-specific appearance and theme overrides.
- JavaScript isolation: jQuery core, jQuery Migrate, Bootstrap dropdown behavior, menuAim, and the custom navbar handlers.

## Navigation pattern: parent and child pages

The commented-out `JOEL<strong>DOMBEK</strong>` brand link in the source is an intentional alternate pattern, not dead markup to discard.

- **Top-level / parent page:** use the JOELDOMBEK brand link to return to the site's primary root.
- **Child page:** replace the brand link with a **← Go Back** link to the parent page (or use browser history only when that is explicitly the intended behavior).
- The parent/child relationship should remain clear in both the destination URL and the visible affordance. A child page should not accidentally send visitors to an unrelated global root.

The original page currently contains nested navbar wrappers, duplicate `id="navbar"` attributes, and duplicate mobile toggle buttons. The fork keeps the original structure for reference but removes duplicate IDs from the cloned wrapper markup so selectors are not ambiguous. These structural defects are candidates for controlled experiments, not evidence that the design intent should be discarded.

## Confirmed source dependencies

### CSS currently loaded by the source page

The original `sandbox/index.html` loads these local stylesheets:

| File | Initial assessment |
|---|---|
| `greybox/css/coma.css` | Bootstrap 3-era base/layout styles and navbar/dropdown/collapse structural rules; also contains extensive unrelated site styling |
| `css/tao.css` | General site layout helpers; the navbar-specific match found so far is `body.with-navbar` |
| `css/lib.css` | Not yet isolated; inspect for utility or component dependencies before removing |
| `css/sandbox.css` | Clear navbar-specific visual overrides, including link typography, brand SVG, and `#sandbox.parallax #navbar` |
| `css/packet.css` | Not yet isolated; inspect for any selectors affecting the navbar or its containing layout |
| `css/prompt.css` | Not yet isolated; inspect for any selectors affecting the navbar or its containing layout |
| `style-guide/css/theme.css` | Theme variables and global theme behavior; exact navbar contribution still needs selector-level tracing |
| `style-guide/css/enlarge.css` | Image-enlargement behavior; likely unrelated to navigation, but verify before removing |

The page's own stylesheet (when this fork is further isolated) should eventually contain only the navbar-specific overrides required by the test. Do not assume that a stylesheet is unnecessary merely because its filename does not mention navigation.

### JavaScript currently loaded

The source page loads Modernizr, the WordPress-hosted jQuery 1.11.3 file, jQuery Migrate 1.2.1, `js/sandbox.js`, `greybox/js/main.js`, and several other page scripts.

Important findings:

1. `js/sandbox.js` uses jQuery for the **back-to-top** control: document ready, window scroll, `fadeIn()`, `fadeOut()`, click handling, and `animate({ scrollTop })`. It does not implement the navbar.
2. `greybox/js/main.js` is a large bundled legacy script, not a navbar-only file. It includes the site's custom navbar initialization and menuAim interaction. The navbar code calls `menuAim()`, Bootstrap's `dropdown("toggle")`, jQuery event methods, `css()`, `toggleClass()`, and `fadeToggle()`.
3. The navbar code also uses Modernizr's `mq()` helper to distinguish wider-screen behavior from touch/mobile behavior.
4. The same `main.js` bundle includes other unrelated features (including carousel/swipe, picturefill, Google Maps, and inactive-tab title behavior). It should not be copied wholesale into a future modular navbar.
5. The page's Bootstrap 3 JavaScript CDN include is commented out. The legacy `main.js` bundle itself contains the Bootstrap dropdown plugin implementation (`a.fn.dropdown`) and its data API, as well as the custom menuAim plugin. A separate Bootstrap JS include is therefore not required for this source page's navbar.
6. The HTML includes jQuery 1.11.3 twice in different places: WordPress's `jquery.js?ver=1.11.3` in the head and Google's CDN `jquery.min.js` near the end of the body. It also loads jQuery Migrate 1.2.1 after the head copy. This is redundant and can create plugin-instance conflicts if plugins are attached to one jQuery instance and a second instance later replaces the global `window.jQuery` / `window.$`.

### Which jQuery file is actually used?

The two jQuery URLs both identify version 1.11.3, but they are separate script downloads and therefore separate runtime instances. The navbar's jQuery instance can be identified by script order: the head's WordPress-hosted jQuery is the global when `main.js` runs, so the navbar initialization and its plugin closures use that first instance. The later Google CDN copy replaces the global only for scripts that execute after it.

The order is significant:

- Head: WordPress jQuery 1.11.3 → jQuery Migrate 1.2.1.
- End of body: `sandbox.js` → `main.js` → quote/contact scripts → commented Bootstrap JS → Google CDN jQuery 1.11.3 → typed-content → theme.js (and KUMO on the source page).

The navbar initialization in `main.js` executes against the WordPress jQuery 1.11.3 instance from the head (with Migrate 1.2.1 attached). `sandbox.js` also runs before `main.js`, so its back-to-top handlers use that same first instance. The later Google CDN jQuery 1.11.3 copy replaces the global only after the navbar code has initialized; scripts loaded after it (such as `typed-content.js` and `theme.js`) use the second instance. The earlier handlers continue to exist, but plugins/data attached to the first instance are not transferred to the second. For the navbar specifically, the first WordPress copy is the one in use; the second copy is redundant for this page's nav.

### Likely jQuery / plugin features used

| Feature | Evidence | Why it matters |
|---|---|---|
| Core event/ready APIs | `$(document).ready()`, `.on()`, `.click()`, `.bind()`, `.trigger()` | Initializes and responds to navigation events |
| Class and style APIs | `.addClass()`, `.removeClass()`, `.toggleClass()`, `.css()` | Controls open/closed navbar state and mobile menu sizing |
| Animation APIs | `.fadeToggle()` in navbar; `.fadeIn()`, `.fadeOut()`, `.animate()` in back-to-top | Provides transitions |
| Traversal / selectors | `.find()`, `.filter()`, `.parent()`, `.siblings()`, `.hasClass()` | Finds dropdown items and updates sibling menu state |
| menuAim plugin | `a(".navbar-nav").menuAim(...)` | Controls desktop hover intent for dropdown menus |
| Bootstrap dropdown plugin | `.dropdown("toggle")` and `data-toggle="dropdown"` | Dropdown state and related Bootstrap events |
| Modernizr | `Modernizr.mq(...)` | Branches between desktop and compact/touch navigation behavior |

jQuery Migrate is a compatibility layer for older jQuery APIs. Its presence indicates that some legacy code may rely on APIs removed or changed across jQuery versions, but the current source has not yet been audited to identify a specific Migrate warning. Do not assume it is required by the navbar until the console is checked with and without it.

## jQuery documentation / references

- [jQuery 1.11 API documentation](https://api.jquery.com/) — core selectors, traversal, events, classes, CSS, and effects.
- [jQuery Migrate](https://github.com/jquery/jquery-migrate) — compatibility plugin and migration warnings.
- [Bootstrap 3 JavaScript: Dropdown](https://getbootstrap.com/docs/3.4/javascript/#dropdowns) — data API, `.dropdown('toggle')`, and dropdown events.
- [menuAim](https://github.com/kamens/jQuery-menu-aim) — hover-intent menu plugin used by the bundled navbar code.
- [Modernizr](https://modernizr.com/docs) — feature detection; the source specifically calls `Modernizr.mq()`.

The page includes jQuery 1.11.3 and Migrate 1.2.1 by URL/version marker. `greybox/js/main.js` is not a second jQuery core: it is a plugin/site bundle that expects a preloaded jQuery global. Its contents include menuAim, Bootstrap 3 dropdown logic, jQuery Mobile touch/swipe helpers, and other unrelated site plugins. The exact build/version metadata for every bundled plugin still needs confirmation from source/license headers and browser inspection.

## Local dependency preservation

The fork now vendors pinned, minified legacy dependencies under `vendor/`:

| Local file | Version | Source | Notes |
|---|---|---|---|
| `vendor/jquery-1.11.3.min.js` | jQuery 1.11.3 | [jquery/jquery, tag `1.11.3`](https://github.com/jquery/jquery/tree/1.11.3) | Official minified distribution; MIT license header retained |
| `vendor/jquery-migrate-1.2.1.min.js` | Migrate 1.2.1 | [cdnjs/cdnjs asset](https://github.com/cdnjs/cdnjs/tree/master/ajax/libs/jquery-migrate/1.2.1) | Official versioned minified build; MIT license header retained |

These are preserved upstream release files matching the versions declared by the legacy page, not a byte-for-byte copy of the WordPress-hosted file. The test fork loads the local jQuery once, then Migrate immediately after it, and removes the second Google CDN jQuery include. This gives the navbar, `sandbox.js`, and `main.js` one consistent jQuery instance while preserving the legacy version for controlled comparison. The original `sandbox/index.html` remains unchanged in its original dependency order as the reference baseline.

Do not silently substitute a newer jQuery release or alter the vendored originals. Once the baseline has been tested, identify the smallest subset of plugins and handlers required for the navbar.

## Investigation sequence

1. Keep this fork as the baseline and compare its markup against the source page.
2. Verify which CSS files contribute to the navbar by disabling one stylesheet at a time.
3. Trace the full `main.js` navbar block and identify the embedded menuAim / dropdown implementations.
4. Test one jQuery 1.11.3 instance, then test whether Migrate is needed.
5. Confirm whether the Bootstrap dropdown plugin is bundled in `main.js` and whether its data API is used.
6. Remove unrelated page scripts from a separate test variant—not from the baseline.
7. Extract the navbar markup, styles, and minimal behavior into a modular component only after the dependency graph is understood.
8. Verify desktop hover, click, touch, keyboard, focus, responsive layout, and parent/child link behavior.

## Current status

- [x] Baseline fork created from `sandbox/index.html`.
- [x] Initial CSS/JS dependency inventory documented.
- [x] Local jQuery 1.11.3 and Migrate 1.2.1 release files vendored; version/license headers retained.
- [ ] Browser-based dependency isolation completed.
- [ ] Browser-based dependency isolation completed.
- [ ] Navbar extracted into a minimal independent implementation.

This README is the working design and investigation record. Update it as findings become confirmed; distinguish observed behavior from hypotheses.
