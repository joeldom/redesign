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
| `greybox/css/coma.css` | Bootstrap 3-era base/layout styles and navbar/dropdown/collapse structural rules; also contains extensive unrelated site styling. Its header explicitly says **DO NOT WORK IN THIS FILE**—treat it as a reference and extract only the needed rules elsewhere |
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
2. `greybox/js/main.js` is a large bundled legacy script, not a navbar-only file. It includes the site's custom navbar initialization, menuAim plugin, Bootstrap dropdown plugin, and Bootstrap collapse plugin. The navbar code calls `menuAim()`, Bootstrap's `dropdown("toggle")`, jQuery event methods, `css()`, `toggleClass()`, and `fadeToggle()`.
3. The navbar code also uses Modernizr's `mq()` helper to distinguish wider-screen behavior from touch/mobile behavior.
4. The same `main.js` bundle includes other unrelated features (including carousel/swipe, picturefill, Google Maps, and inactive-tab title behavior). It should not be copied wholesale into a future modular navbar.
5. Before setting up its custom handlers, the navbar code calls `$(document).off("click.bs.dropdown.data-api")`, disabling Bootstrap's default delegated dropdown click handler. It then installs its own menuAim, click, and touchend behavior. This is a major reason the navigation cannot be understood by looking at the Bootstrap plugin alone.
6. The page's Bootstrap 3 JavaScript CDN include is commented out. The legacy `main.js` bundle itself contains the Bootstrap dropdown plugin implementation (`a.fn.dropdown`) and its data API, as well as the custom menuAim plugin. A separate Bootstrap JS include is therefore not required for this source page's navbar.
7. The HTML includes jQuery 1.11.3 twice in different places: WordPress's `jquery.js?ver=1.11.3` in the head and Google's CDN `jquery.min.js` near the end of the body. It also loads jQuery Migrate 1.2.1 after the head copy. This is redundant and can create plugin-instance confusion if plugins are attached to one jQuery instance and a second instance later replaces the global `window.jQuery` / `window.# NAV DEEPDIVE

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
| `greybox/css/coma.css` | Bootstrap 3-era base/layout styles and navbar/dropdown/collapse structural rules; also contains extensive unrelated site styling. Its header explicitly says **DO NOT WORK IN THIS FILE**—treat it as a reference and extract only the needed rules elsewhere |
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
2. `greybox/js/main.js` is a large bundled legacy script, not a navbar-only file. It includes the site's custom navbar initialization, menuAim plugin, Bootstrap dropdown plugin, and Bootstrap collapse plugin. The navbar code calls `menuAim()`, Bootstrap's `dropdown("toggle")`, jQuery event methods, `css()`, `toggleClass()`, and `fadeToggle()`.
3. The navbar code also uses Modernizr's `mq()` helper to distinguish wider-screen behavior from touch/mobile behavior.
4. The same `main.js` bundle includes other unrelated features (including carousel/swipe, picturefill, Google Maps, and inactive-tab title behavior). It should not be copied wholesale into a future modular navbar.
5. Before setting up its custom handlers, the navbar code calls `$(document).off("click.bs.dropdown.data-api")`, disabling Bootstrap's default delegated dropdown click handler. It then installs its own menuAim, click, and touchend behavior. This is a major reason the navigation cannot be understood by looking at the Bootstrap plugin alone.
6. The page's Bootstrap 3 JavaScript CDN include is commented out. The legacy `main.js` bundle itself contains the Bootstrap dropdown plugin implementation (`a.fn.dropdown`) and its data API, as well as the custom menuAim plugin. A separate Bootstrap JS include is therefore not required for this source page's navbar.
.

### Which jQuery file is actually used?

The original source uses two separate jQuery 1.11.3 downloads. The navbar uses the **WordPress-hosted copy in the head**: it is the active global when `greybox/js/main.js` runs, and that file closes over the jQuery object it receives. `sandbox.js` also runs before `main.js`, so it uses that first instance. The Google CDN copy is loaded only after `main.js` and therefore replaces the global for later scripts such as `typed-content.js` and `theme.js`; it does not replace the jQuery object already captured by the navbar code. For the navbar, that second copy is redundant.

The fork now loads one locally vendored jQuery 1.11.3 instance followed by Migrate 1.2.1, and omits the late Google CDN copy. This is a controlled test setup; the original page remains unchanged for comparison.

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

### Custom navbar behavior traced in `main.js`

- The bundle selects all `.navbar` elements into one jQuery collection, so the source's nested navbar wrappers are both included.
- It calls `menuAim()` on `.navbar-nav`. On desktop (at least 768px), the `activate` callback opens the hovered dropdown through Bootstrap's `.dropdown("toggle")`; `deactivate` closes it. The configured `submenuDirection` is `below`.
- The custom desktop click handler prevents the default click and follows the dropdown trigger's `href` directly. Hover intent is therefore the normal way to reveal desktop menus.
- In the compact layout, the first tap on a closed dropdown opens it; a subsequent tap on that same open trigger follows its `href`. The `touchend` handler also prevents the native event and handles menu item navigation itself.
- The `.navbar-toggle` click handler toggles the `in` class on the navbar collection, sets the responsive-collapse height to viewport height plus 40px, moves the toggle near the viewport bottom, and fades `.icon-chevron-up` / `.icon-bar` descendants.
- The source markup has two `.navbar` wrappers and two `.navbar-toggle` buttons. The fork retains that nested/duplicate structure for diagnosis but keeps only one `id="navbar"` on the outer wrapper so CSS selectors and IDs remain valid. This is a deliberate diagnostic baseline, not a final markup recommendation.
- The toggle's fade selector targets `.icon-chevron-up, .icon-bar`, while the visible custom hamburger uses `.ventnav` with an SVG. That mismatch may mean the intended icon animation no longer applies; test before changing it.

## jQuery documentation / references

- [jQuery 1.11 API documentation](https://api.jquery.com/) — core selectors, traversal, events, classes, CSS, and effects.
- [jQuery Migrate](https://github.com/jquery/jquery-migrate) — compatibility plugin and migration warnings.
- [jQuery Migrate 1.2.1 release notes](https://blog.jquery.com/2013/05/08/jquery-migrate-1-2-1-released/) — confirms the preserved compatibility-plugin version.
- [menuAim](https://github.com/kamens/jQuery-menu-aim) — hover-intent menu plugin used by the bundled navbar code.
- [Modernizr](https://modernizr.com/docs) — feature detection; the source specifically calls `Modernizr.mq()`.
- [Bootstrap 3 JavaScript documentation](https://getbootstrap.com/docs/3.4/javascript/#dropdowns) — confirms the `.dropdown('toggle')` API, `data-toggle="dropdown"`, `.open` state, and namespaced dropdown events.
- [jQuery menuAim README](https://github.com/kamens/jQuery-menu-aim) — explains the mouse-trajectory / hover-intent behavior and the `activate`, `deactivate`, and `submenuDirection` options.

The page includes jQuery 1.11.3 and Migrate 1.2.1 by URL/version marker. `greybox/js/main.js` is not a second jQuery core: it is a plugin/site bundle that expects a preloaded jQuery global. Its contents include menuAim, Bootstrap 3 dropdown and collapse logic, jQuery Mobile virtual mouse/touch/swipe helpers, and other unrelated site plugins. The dropdown implementation follows Bootstrap 3's `.open` class and `.bs.dropdown` event API, but the exact Bootstrap minor release embedded in this concatenated bundle is not confirmed by a visible version marker.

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


## Custom `.ventnav` nine-triangle icon

The `.ventnav` class is intentional project-specific styling for Joel's custom SVG navigation icon: a nine-triangle design created to replace the stock hamburger icon. It is not a Bootstrap icon class and should not be treated as a missing or mismatched selector.

Future interaction design should explore the SVG as a small stateful navigation control rather than replacing it:

- **Closed / idle:** the original nine-triangle resting composition.
- **Open / active:** a deliberate animation or transformation that communicates the menu has opened.
- **Open / settled idle:** a stable open-state treatment after the transition, without requiring perpetual motion.
- **Accessibility:** preserve a clear accessible name and expanded state on the actual toggle button; support reduced-motion preferences and ensure the icon's animation is not the only indication of menu state.

Keep the existing SVG artwork and `.ventnav` styling as the visual baseline. Prototype animation separately so the original icon can always be restored and compared.

## Mobile dark-mode audit

The mobile/compact navigation reuses the same underlying navbar markup and custom behavior rather than switching to an entirely separate navigation component. Its dark-mode appearance is not yet confirmed. It may have been an unfinished styling task in the original implementation.

Add an explicit test pass for the compact menu in every supported theme, especially:

- menu closed (navbar and toggle);
- menu expanded (panel/background and links);
- dropdown opened (submenu background, text, indicators and focus/hover states);
- active/current page and keyboard focus;
- contrast over the page content and while the fixed navbar is visible.

Do not assume that desktop dark-mode styling automatically covers the expanded mobile panel. Trace the theme selectors and computed styles at the compact breakpoint before deciding whether a separate dark-mode rule is needed.

## Current status

- [x] Baseline fork created from `sandbox/index.html`.
- [x] Initial CSS/JS dependency inventory documented.
- [x] Local jQuery 1.11.3 and Migrate 1.2.1 release files vendored; version/license headers retained.
- [ ] Browser-based dependency isolation completed.
- [ ] Navbar extracted into a minimal independent implementation.

This README is the working design and investigation record. Update it as findings become confirmed; distinguish observed behavior from hypotheses.
