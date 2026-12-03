# NAV V1 — Standalone Navigation

## Purpose

A first independent implementation extracted from the legacy navbar experiment in the parent Nav directory.

- Entry page: [v1/index.html](./index.html)
- Behavior: [v1/nav.js](./nav.js)
- Local component overrides: [v1/nav-v1.css](./nav-v1.css)

## Implementation

V1 uses browser-native JavaScript. It does not load jQuery, jQuery Migrate, Bootstrap JavaScript, menuAim, or Modernizr. It retains the established site CSS stack as a visual starting point and adds a small local stylesheet for explicit responsive states.

The markup has one navbar root, one navigation panel, one mobile toggle, and the three menu groups. The custom nine-triangle .ventnav SVG is preserved.

## Behavior implemented

- Desktop dropdowns open on pointer hover and close after a short leave delay.
- On compact layouts, the first activation opens a dropdown; activating its parent again follows its destination.
- Placeholder parent links act as disclosure controls.
- The mobile toggle updates aria-expanded, its accessible label, and the navbar open state.
- Escape closes an open dropdown or mobile panel and returns focus to its controller.
- Clicking outside closes open menus.
- Breakpoint changes reset transient menu state.
- The icon has a simple open-state rotation as a placeholder for later animation design; its artwork is unchanged.

## Deliberate differences from legacy behavior

The original desktop dropdowns use menuAim to account for pointer trajectory. V1 currently uses native pointer enter/leave with a short close delay. It is a simpler first pass, not a behavior-identical replacement. Test whether the original menuAim feel is important before deciding whether to reimplement trajectory-aware intent.

V1 also avoids the legacy script's viewport-height inline sizing and manual toggle repositioning. The mobile panel is positioned and constrained with CSS instead. Test on actual mobile browsers, especially with browser chrome, orientation changes, and scrolling.

## Legacy fallback reference

The legacy greybox/js/main.js script include is intentionally left commented out in index.html, with an explanation beside it.

Do not enable it while nav.js is active. The legacy bundle contains its own jQuery 1.10.2 core, menuAim, Bootstrap plugins, and a second navbar initialization path. Loading both implementations would cause competing event handlers and global jQuery replacement. For a deliberate legacy comparison, comment out nav.js before enabling main.js. The legacy bundle may also require other page dependencies and is not guaranteed to work as a standalone page.

The known-good legacy baseline remains the parent Nav experiment. Do not modify it as part of V1 testing.

## Test checklist

- [ ] Compare desktop hover feel with the original menuAim behavior.
- [ ] Test mouse, touch, keyboard, focus order, and Escape handling.
- [ ] Test actual navigation destinations and parent-link second activation.
- [ ] Audit mobile dark mode, expanded panel, submenu, active/focus states, and contrast.
- [ ] Test the .ventnav open/closed treatment and reduced-motion behavior.
- [ ] Test narrow widths, orientation changes, browser chrome, and scrolling.
- [ ] Check console errors and verify no jQuery or main.js request occurs.
- [ ] Compare transfer size and request count against the legacy baseline.

V1 is an experiment, not a site-wide replacement. Keep main.js as the safe legacy state until behavior and page dependencies have been tested.

## Next steps

1. Run V1 in a browser and record differences from the parent baseline.
2. Fix functional defects before polishing transitions.
3. Decide whether pointer-intent logic is warranted or simpler hover behavior is sufficient.
4. Audit and complete mobile dark-mode styling.
5. Inventory other pages that load main.js and identify which legacy features each still uses.
