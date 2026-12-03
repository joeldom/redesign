/* NAV V1 — standalone navigation.
 * No jQuery, Bootstrap JS, menuAim, or Modernizr dependency.
 */
(() => {
  "use strict";

  const root = document.querySelector("[data-nav-root]");
  if (!root) return;

  const toggle = root.querySelector(".navbar-toggle");
  const panel = root.querySelector(".navbar-responsive-collapse");
  const dropdowns = Array.from(root.querySelectorAll(".dropdown"));
  const desktopQuery = window.matchMedia("(min-width: 768px)");
  const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  let closeTimer = 0;

  if (!toggle || !panel) return;

  const getTrigger = (item) => item.querySelector(":scope > .dropdown-toggle");
  const getMenu = (item) => item.querySelector(":scope > .dropdown-menu");

  function setDropdown(item, open) {
    const trigger = getTrigger(item);
    const menu = getMenu(item);
    if (!trigger || !menu) return;
    item.classList.toggle("open", open);
    item.classList.toggle("active", open);
    trigger.setAttribute("aria-expanded", String(open));
    menu.hidden = !open;
  }

  function closeDropdowns(except = null) {
    dropdowns.forEach((item) => {
      if (item !== except) setDropdown(item, false);
    });
  }

  function setNavigation(open) {
    root.classList.toggle("in", open);
    root.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    panel.hidden = !desktopQuery.matches && !open;
    if (!open) closeDropdowns();
  }

  function toggleDropdown(item) {
    const opening = !item.classList.contains("open");
    closeDropdowns(item);
    setDropdown(item, opening);
  }

  function clearCloseTimer() {
    window.clearTimeout(closeTimer);
  }

  function scheduleClose(item) {
    clearCloseTimer();
    closeTimer = window.setTimeout(() => setDropdown(item, false), 180);
  }

  panel.hidden = !desktopQuery.matches;
  dropdowns.forEach((item) => setDropdown(item, false));
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open navigation");

  toggle.addEventListener("click", () => {
    setNavigation(!root.classList.contains("in"));
  });

  dropdowns.forEach((item, index) => {
    const trigger = getTrigger(item);
    const menu = getMenu(item);
    if (!trigger || !menu) return;

    const menuId = menu.id || "nav-menu-" + (index + 1);
    menu.id = menuId;
    trigger.setAttribute("aria-controls", menuId);
    menu.hidden = true;

    item.addEventListener("pointerenter", (event) => {
      if (!desktopQuery.matches || !hoverQuery.matches || event.pointerType === "touch") return;
      clearCloseTimer();
      closeDropdowns(item);
      setDropdown(item, true);
    });

    item.addEventListener("pointerleave", (event) => {
      if (!desktopQuery.matches || !hoverQuery.matches || event.pointerType === "touch") return;
      scheduleClose(item);
    });

    trigger.addEventListener("click", (event) => {
      const href = trigger.getAttribute("href");
      const hasDestination = href && href !== "#";
      const isOpen = item.classList.contains("open");

      if (!desktopQuery.matches && !isOpen) {
        event.preventDefault();
        toggleDropdown(item);
        return;
      }

      if (!hasDestination) {
        event.preventDefault();
        toggleDropdown(item);
        return;
      }

      if (desktopQuery.matches) closeDropdowns();
    });
  });

  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const openItem = dropdowns.find((item) => item.classList.contains("open"));
    if (openItem) {
      setDropdown(openItem, false);
      getTrigger(openItem)?.focus();
      return;
    }
    if (root.classList.contains("in")) {
      setNavigation(false);
      toggle.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (!root.contains(event.target)) {
      closeDropdowns();
      if (!desktopQuery.matches) setNavigation(false);
    }
  });

  function handleBreakpointChange() {
    clearCloseTimer();
    closeDropdowns();
    if (desktopQuery.matches) {
      panel.hidden = false;
      root.classList.remove("in", "nav-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
    } else {
      setNavigation(false);
    }
  }

  if (desktopQuery.addEventListener) {
    desktopQuery.addEventListener("change", handleBreakpointChange);
  } else {
    desktopQuery.addListener(handleBreakpointChange);
  }
})();