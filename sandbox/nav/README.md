# Nav Deepdive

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

The source page's script order matters. In simplified order, it loads:

1. Modernizr.
2. WordPress-hosted jQuery 1.11.3.
3. jQuery Migrate 1.2.1.
4. Site scripts such as `sandbox.js`.
5. `greybox/js/main.js`.
6. A second Google CDN jQuery 1.11.3 near the end of the document.
7. Later page scripts such as `typed-content.js`, `theme.js`, and `kumo.js`.

**Critical finding: `main.js` bundles jQuery 1.10.2 at its beginning.** Its core ends by assigning that instance to `window.jQuery` and `window.$`. There is no core-level `noConflict()` call to restore the previously loaded jQuery. The file is therefore both a jQuery core distribution and a concatenated plugin/site bundle.

This creates three distinct jQuery instances on the original page:

- WordPress jQuery 1.11.3: used by scripts that execute before `main.js`, including `sandbox.js`.
- Bundled jQuery 1.10.2: installed globally by `main.js`; its following plugin closures, including menuAim and Bootstrap dropdown, attach to this instance. The navbar initialization also receives this instance.
- Google CDN jQuery 1.11.3: loaded after `main.js`; it replaces the global names again for later scripts. It does not transfer plugins or event/data state from the bundled 1.10.2 instance.

The Nav fork currently loads its local jQuery 1.11.3 and Migrate before `main.js`, so it reproduces the same important handoff: earlier page scripts can use 1.11.3, then `main.js` replaces the global with its bundled 1.10.2. The fork omits the late Google copy, so later scripts continue to see the bundled 1.10.2 global. Migrate is attached to the earlier 1.11.3 instance; it does not automatically patch the separate 1.10.2 instance inside `main.js`.

### What in main.js actually handles the navbar?

The navbar initialization is a distinct block near the end of `main.js`, following the legacy tile-resize code. It receives jQuery as `a` and Modernizr as `b`. Its desktop media query is `only all and (min-width: 768px)`.

The navbar's direct dependencies are narrower than the bundle:

| Dependency | What the navbar uses | Keep in a future `nav.js`? |
|---|---|---|
| jQuery core | Selectors, event binding, traversal, class changes, CSS writes, effects, and event triggering | Only if the first extraction deliberately remains jQuery-based |
| menuAim plugin | Desktop hover intent; pointer movement is tracked to avoid switching dropdowns while the pointer is travelling toward a submenu | Reimplement or replace only if preserving this desktop behavior |
| Bootstrap dropdown plugin | `.dropdown("toggle")`, `.open` state, focus handling, and Bootstrap dropdown events | Preserve the required behavior, not necessarily the whole plugin |
| Modernizr `mq()` | Tests the 768px media query to select desktop versus compact behavior | Can be replaced by `matchMedia()` in a standalone implementation |
| Bootstrap collapse plugin | Present in the bundle, but this navbar block does not call `.collapse()` | Not a direct navbar dependency |
| jQuery Mobile virtual mouse/swipe helpers | Present elsewhere in the bundle; the navbar block uses native `touchend`, not the virtual mouse/swipe API | Not required for the navbar block as written |

The navbar block calls these jQuery APIs:

- **Events:** `.on()`, `.off()`, `.trigger()`, and `.blur()`.
- **Classes:** `.addClass()`, `.removeClass()`, `.toggleClass()`, and `.hasClass()`.
- **Traversal / matching:** `.find()`, `.filter()`, `.parent()`, and `.siblings()`.
- **Styles / effects:** `.css()` and `.fadeToggle()`.
- **Other:** `.height()` on the window wrapper and standard selector construction.

The navbar does not need all of jQuery simply because it currently uses jQuery. A future vanilla `nav.js` can use native event listeners, `classList`, `closest()`, `querySelector(All)()`, `matchMedia()`, and CSS transitions. That would remove jQuery as a navbar dependency entirely. Alternatively, a first transitional `nav.js` can keep jQuery while dropping the unrelated plugins and bundle features. These are separate stages; we should measure and test each rather than combine the rewrite with the site-wide rollout.

### Event flow and behavior traced

1. **Bootstrap's default dropdown click handler is disabled.** The navbar block runs `$(document).off("click.bs.dropdown.data-api")`. This removes the document-level click data API handler, but does not remove the plugin's separately registered keyboard handler.
2. **Desktop hover:** `menuAim()` is attached to `.navbar-nav`. At widths of 768px and above, its `activate` callback opens the hovered dropdown with `.dropdown("toggle")`; `deactivate` closes it and blurs the trigger. `exitMenu` checks the navbar's `.active` state before allowing the menu to exit. The configured submenu direction is `below`.
3. **Touch:** a `touchend` handler is attached to each `.navbar-nav`. It prevents the native event and stops propagation. The first touch on a closed dropdown opens it; a touch on an already-open dropdown follows its `href`. Other touched targets are navigated to directly.
4. **Click:** a click handler is attached to each `.dropdown-toggle`. On desktop it follows the link. In the compact layout, the first click opens the dropdown and a subsequent click follows the link.
5. **Dropdown lifecycle:** document-level `show.bs.dropdown` and `hide.bs.dropdown` listeners add or remove `.in` on the selected navbar collection.
6. **Main menu toggle:** every `.navbar-toggle` receives a click handler. It toggles `.in` on the navbar collection. When opening, it sets each responsive-collapse panel's height to viewport height + 40px, moves the toggle to viewport height - 70px, and fades `.icon-chevron-up, .icon-bar`. When closing, it sets panel height to zero, sets the toggle top to 3px, and fades those same icon selectors.

### Potential defects to test before extraction

These are code-level observations, not confirmed runtime failures:

- **Nested click targets:** the dropdown click handler uses `a(c.target)` to find the link and its `href`. If the user clicks a child element inside the anchor (for example, an icon or span), `c.target` is that child, not the anchor. The touch handler has a similar assumption when checking whether the event target itself matches `.dropdown-toggle`. A robust rewrite should resolve the actual trigger with `closest()` / `currentTarget`.
- **Malformed event name:** one compact-layout click branch calls `.trigger(".hide.bs.dropdown")` with a leading period, while the touch branch correctly calls `.trigger("hide.bs.dropdown")`. The former will not emit the expected Bootstrap hide event and may leave the document-level navbar state out of sync.
- **Custom icon mismatch:** the toggle handler fades `.icon-chevron-up, .icon-bar`, but the visible custom hamburger is the project's `.ventnav` nine-triangle SVG. That selector does not animate the custom SVG. Keep the icon's artwork and styling; handle its state separately in the new implementation.
- **Duplicate markup:** the original source has nested navbar wrappers and duplicate toggle buttons. The script selects all `.navbar` elements and binds to all `.navbar-toggle` elements, so the nesting can amplify class/style changes. The fork keeps this for comparison but has removed duplicate IDs.

### What is unrelated to the navbar?

`main.js` also contains jQuery core plus multiple independent features and plugins, including carousel, modal, collapse, picturefill, Google Maps, tile resizing, virtual mouse/touch/swipe support, and other site behavior. Some may still be needed by pages that currently load the bundle. Do not delete or split those features globally until their page usage has been inventoried.

The safest extraction strategy is to keep the current `main.js` + jQuery setup as a rollback baseline, build and test a standalone `nav.js` against the Nav fork, then identify which pages still need `main.js` for other legacy features. A page should not load both implementations of the same navbar behavior at once.

### jQuery documentation / references

- [jQuery API](https://api.jquery.com/) — core selectors, traversal, events, classes, CSS, and effects.
- [jQuery `noConflict()`](https://api.jquery.com/jQuery.noConflict/) — explains how separate jQuery instances can restore or retain global names.
- [jQuery Migrate](https://github.com/jquery/jquery-migrate) — compatibility plugin and migration warnings.
- [jQuery Migrate 1.2.1 release notes](https://blog.jquery.com/2013/05/08/jquery-migrate-1-2-1-released/) — confirms the preserved compatibility-plugin version.
- [menuAim](https://github.com/kamens/jQuery-menu-aim) — hover-intent plugin used by the bundled navbar code.
- [Modernizr](https://modernizr.com/docs) — feature detection; the source specifically calls `Modernizr.mq()`.
- [Bootstrap 3 JavaScript documentation](https://getbootstrap.com/docs/3.4/javascript/#dropdowns) — dropdown API, `.open` state, and namespaced events.

## Local dependency preservation

The fork now vendors pinned, minified legacy dependencies under `vendor/`:

| Local file | Version | Source | Notes |
|---|---|---|---|
| `vendor/jquery-1.11.3.min.js` | jQuery 1.11.3 | [jquery/jquery, tag `1.11.3`](https://github.com/jquery/jquery/tree/1.11.3) | Official minified distribution; MIT license header retained |
| `vendor/jquery-migrate-1.2.1.min.js` | Migrate 1.2.1 | [cdnjs/cdnjs asset](https://github.com/cdnjs/cdnjs/tree/master/ajax/libs/jquery-migrate/1.2.1) | Official versioned minified build; MIT license header retained |

These are preserved upstream release files matching the versions declared by the legacy page, not a byte-for-byte copy of the WordPress-hosted file. The test fork loads the local jQuery once, then Migrate immediately after it, and removes the second Google CDN jQuery include. This gives scripts that run before `main.js` (including `sandbox.js`) one local jQuery 1.11.3 instance. It does **not** give the navbar and `main.js` that same instance: `main.js` replaces the global with its embedded jQuery 1.10.2, and its bundled plugins and navbar initialization use that copy. The vendored 1.11.3 and Migrate files are useful for testing the pre-bundle scripts, but they are not proof that the navbar is running on 1.11.3. The original `sandbox/index.html` remains unchanged as the reference baseline.

Do not silently substitute a newer jQuery release or alter the vendored originals. Once the baseline has been tested, identify the smallest subset of plugins and handlers required for the navbar.

## Investigation sequence

1. Keep this fork as the baseline and compare its markup against the source page.
2. Verify which CSS files contribute to the navbar by disabling one stylesheet at a time.
3. Trace the full `main.js` navbar block and identify the embedded menuAim / dropdown implementations.
4. Validate the legacy jQuery instances and Migrate requirement separately; do not conflate that compatibility test with the vanilla V1 experiment.
5. Confirm which bundled Bootstrap dropdown behaviors the legacy baseline actually uses, including keyboard handling.
6. Compare the standalone V1 page against the untouched legacy baseline, removing unrelated dependencies only in isolated variants.
7. Refine the V1 markup, styles, and behavior based on browser testing; keep the legacy baseline unchanged.
8. Verify desktop hover, click, touch, keyboard, focus, responsive layout, and parent/child link behavior.


## V1 standalone extraction

The first independent implementation now lives in [v1/](./v1/). It has its own [index.html](./v1/index.html), [nav.js](./v1/nav.js), and [nav-v1.css](./v1/nav-v1.css).

V1 intentionally does not load jQuery, Migrate, Bootstrap JavaScript, menuAim, Modernizr, or the legacy main.js bundle. It uses native browser APIs for dropdowns, responsive state, keyboard Escape handling, and the mobile toggle. The custom nine-triangle .ventnav artwork is retained.

The legacy main.js script remains in the V1 HTML as a commented-out comparison reference, with an adjacent explanation. Do not enable it while nav.js is active: main.js bundles jQuery 1.10.2 and registers its own navbar handlers. For a deliberate fallback test, disable nav.js before enabling main.js. The parent Nav page remains the legacy baseline; V1 is a separate experiment.

The initial desktop hover implementation uses pointer enter/leave with a short close delay rather than menuAim's pointer-trajectory logic. This is an intentional first approximation and must be compared against the original before deciding whether to implement a more sophisticated hover-intent algorithm.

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
- [x] First standalone navbar extraction created in `v1/`.
- [ ] Browser-tested and compared against the legacy baseline.

This README is the working design and investigation record. Update it as findings become confirmed; distinguish observed behavior from hypotheses.
