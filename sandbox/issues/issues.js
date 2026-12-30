
(function () {
    "use strict";
    const DATA_URL = "issues.json";
    const $ = (selector, root = document) => root.querySelector(selector);
    const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
    const priorityLabel = value => ({1:"P1 · Immediate",2:"P2 · High",3:"P3 · Planned",4:"P4 · Later"}[value] || "Unranked");
    const stageLabel = value => ({active:"Active",planned:"Planned",backlog:"Backlog",review:"Review"}[value] || value);
    const linkMarkup = links => (links || []).map(link =>
        '<a href="' + escapeHTML(link.url) + '"' + (link.external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
        escapeHTML(link.label) + ' ↗</a>'
    ).join("");
    function renderStats(data) {
        const items = data.workstreams.flatMap(stream => stream.items);
        const open = items.filter(item => item.stage !== "complete");
        const features = items.filter(item => item.type === "feature");
        const experiments = items.filter(item => item.type === "experiment");
        $("#stats").innerHTML = [
            [data.workstreams.length,"Workstreams"],
            [open.length,"Open items"],
            [features.length,"Features"],
            [experiments.length,"Experiments"]
        ].map(([value,label]) => '<div class="issue-stat"><span class="issue-stat-value">' + value +
            '</span><span class="issue-stat-label">' + label + '</span></div>').join("");
        $("#item-count").textContent = items.length + " tracked";
        $("#updated-label").textContent = data.meta.label || "Working draft";
    }
    function itemMarkup(item) {
        const versions = item.versions?.length ? '<div class="version-row" aria-label="Available versions">' +
            item.versions.map((version,index) => '<span class="version-tag' + (index === item.versions.length - 1 ? ' version-latest' : '') + '">' +
                escapeHTML(version) + '</span>').join("") + '</div>' : "";
        const severity = item.severity ? '<span class="severity-tag">' + escapeHTML(item.severity) + '</span>' : "";
        const links = linkMarkup(item.links);
        const tags = (item.tags || []).map(tag => '<span class="work-tag">' + escapeHTML(tag) + '</span>').join("");
        const searchable = [
            item.title, item.description, item.type, item.stage,
            ...(item.tags || []),
            ...(item.details || []).map(detail => typeof detail === "string" ? detail : detail.text),
            item.context?.summary, item.context?.rationale, item.context?.desiredOutcome,
            item.conceptPrompt
        ].filter(Boolean).join(" ").toLowerCase();
        const hasDetail = Boolean(item.details?.length || item.context || item.conceptPrompt || item.preview);
        const detailButton = hasDetail ? '<button class="work-item-detail-toggle" type="button" aria-expanded="false" aria-controls="detail-' + escapeHTML(item.id) + '" data-detail-toggle="' + escapeHTML(item.id) + '">View Issue</button>' : "";
        const detailPanel = hasDetail ? '<div class="work-item-detail" id="detail-' + escapeHTML(item.id) + '" hidden>' +
            (item.details?.length ? '<h5>Work items</h5><ul class="work-item-detail-list">' + item.details.map(detail => { const text = typeof detail === "string" ? detail : detail.text; const completed = typeof detail === "object" && detail.completed === true; return '<li>' + (completed ? '<s>' : '') + escapeHTML(text) + (completed ? '</s>' : '') + '</li>'; }).join("") + '</ul>' : '') +
            (item.context ? '<h5>Context</h5><p>' + escapeHTML(item.context.summary) + '</p><h5>Why it matters</h5><p>' + escapeHTML(item.context.rationale) + '</p><h5>Desired outcome</h5><p>' + escapeHTML(item.context.desiredOutcome) + '</p>' : '') +
            (item.conceptPrompt ? '<h5>Concept image prompt</h5><p>Use this prompt to generate a standalone visual exploration for this issue. It is a reference brief, not an implementation specification.</p><pre class="concept-prompt"><code>' + escapeHTML(item.conceptPrompt) + '</code></pre>' : '') +
            (item.preview ? '<h5>Live experience preview</h5><p>The preview is supporting context. The issue record remains the source of its purpose, decisions, and history.</p><iframe class="issue-preview-frame" src="' + escapeHTML(item.preview.url) + '" title="' + escapeHTML(item.preview.title || item.title) + '" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>' : '') +
            '</div>' : "";
        return '<article class="work-item" data-type="' + escapeHTML(item.type) + '" data-stage="' + escapeHTML(item.stage) +
            '" data-search="' + escapeHTML(searchable) + '"><div class="work-item-main"><div class="work-item-title-row"><h4>' +
            escapeHTML(item.title) + '</h4><span class="work-tag">' + escapeHTML(item.type) + '</span></div><p>' +
            escapeHTML(item.description) + '</p>' + versions + (links ? '<div class="work-item-links">' + links + '</div>' : "") +
            '</div><div class="work-item-meta"><div class="work-item-meta-tags"><span class="priority-tag priority-p' + item.priority + '">' +
            priorityLabel(item.priority) + '</span><span class="stage-tag stage-' + escapeHTML(item.stage) + '">' +
            stageLabel(item.stage) + '</span>' + severity + tags + '</div>' +
            (detailButton ? '<div class="work-item-actions">' + detailButton + '</div>' : '') +
            '</div>' + detailPanel + '</article>';
    }
    function renderWorkstreams(data) {
        $("#workstreams").innerHTML = data.workstreams.map(stream => {
            const visibleItems = stream.items.length;
            return '<section class="workstream" data-stream="' + escapeHTML(stream.id) + '"><header class="workstream-head"><div>' +
                '<div class="workstream-kicker"><span class="priority-tag priority-p' + stream.priority + '">' + priorityLabel(stream.priority) +
                '</span><span class="work-tag">' + escapeHTML(stream.area) + '</span></div><h3>' + escapeHTML(stream.title) +
                '</h3><p>' + escapeHTML(stream.description) + '</p></div><span class="workstream-count">' +
                visibleItems + ' items</span></header><div class="work-items">' + stream.items.map(itemMarkup).join("") +
                '</div></section>';
        }).join("");
        applyFilters();
    }
    function applyFilters(queryOverride) {
        const quickMode = document.body.classList.contains("quick-lookup-active");
        const query = (typeof queryOverride === "string" ? queryOverride : $("#issue-search").value).trim().toLowerCase();
        const type = quickMode ? "" : $("#type-filter").value;
        const stage = quickMode ? "" : $("#status-filter").value;
        let visible = 0;
        document.querySelectorAll(".work-item").forEach(item => {
            const match = (!query || item.dataset.search.includes(query)) &&
                (!type || item.dataset.type === type) && (!stage || item.dataset.stage === stage);
            item.hidden = !match;
            if (match) visible++;
        });
        document.querySelectorAll(".workstream").forEach(stream => {
            const hasVisible = [...stream.querySelectorAll(".work-item")].some(item => !item.hidden);
            stream.hidden = !hasVisible;
        });
        $("#filter-count").textContent = visible + " shown";
        const quickCount = $("#quick-filter-count");
        if (quickCount && quickMode) {
            quickCount.textContent = visible + (visible === 1 ? " matching item" : " matching items");
        }
    }

    // Quick lookup is deliberately separate from the full backlog search.
    // A printable key pressed anywhere on the page transfers focus here and
    // starts the lookup immediately; Escape clears the quick mode.
    const quickSearch = $("#quick-search");
    const quickClear = $("#quick-search-clear");
    function updateQuickLookup() {
        const query = quickSearch.value.trim();
        const active = Boolean(query);
        document.body.classList.toggle("quick-lookup-active", active);
        quickClear.hidden = !active;
        if (active) {
            applyFilters(query);
        } else {
            applyFilters();
            $("#quick-filter-count").textContent = "Type to jump straight to an issue, feature, or experiment.";
        }
    }
    quickSearch.addEventListener("input", updateQuickLookup);
    quickClear.addEventListener("click", () => {
        quickSearch.value = "";
        updateQuickLookup();
        quickSearch.focus();
    });
    quickSearch.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            quickSearch.value = "";
            updateQuickLookup();
            quickSearch.blur();
            event.preventDefault();
        }
    });
    document.addEventListener("keydown", event => {
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key.length !== 1 || /\\s/.test(event.key)) return;
        const target = event.target;
        if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName))) return;
        quickSearch.focus();
        quickSearch.value = event.key;
        updateQuickLookup();
        event.preventDefault();
    }, true);

    // Expand/collapse a work item's context and optional live preview.
    $("#workstreams").addEventListener("click", event => {
        const button = event.target.closest("[data-detail-toggle]");
        if (!button) return;
        const panel = $("#" + button.getAttribute("aria-controls"));
        const expanded = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", String(!expanded));
        panel.hidden = expanded;
        button.textContent = expanded ? "View Issue" : "Hide Issue";
    });

    // Prototype-only contact selection: allow multiple channels and reveal each matching field.
    // Hidden fields retain their values when a channel is deselected, but are not required or focusable.
    // This is not account authentication. The Bluehost PHP endpoint must repeat validation,
    // normalize/allowlist provider URLs, rate-limit, and keep OAuth credentials server-side.
    const contactForm = $("#issue-intake-form");
    if (contactForm) {
        const contactNote = $("#contact-selection-note");
        const contactChoices = [...contactForm.querySelectorAll('input[name="contactMethod"]')];
        const contactFields = [...contactForm.querySelectorAll("[data-contact-field]")];
        const contactLabels = {
            x: "X / Twitter profile",
            github: "GitHub profile",
            discord: "Discord username",
            linkedin: "LinkedIn profile",
            facebook: "Facebook profile",
            twitch: "Twitch profile",
            spotify: "Spotify profile",
            whatsapp: "WhatsApp number",
            email: "email address",
            phone: "phone number"
        };
        const updateContactSelection = () => {
            const selected = contactChoices.filter(choice => choice.checked);
            const selectedValues = selected.map(choice => choice.value);

            contactFields.forEach(field => {
                const active = selectedValues.includes(field.dataset.contactField);
                const panel = field.closest("[data-contact-panel]");
                if (panel) panel.hidden = !active;
                field.required = active;
                field.setAttribute("aria-required", String(active));
            });

            // Require at least one contact method without requiring every checkbox.
            if (contactChoices.length) {
                contactChoices[0].setCustomValidity(selected.length ? "" : "Select at least one preferred contact method.");
            }

            if (!selected.length) {
                contactNote.textContent = "Select one or more contact methods. The matching detail fields will appear below.";
            } else {
                contactNote.textContent = "Selected contact methods: " +
                    selected.map(choice => contactLabels[choice.value]).join(", ") +
                    ". You can select multiple. Deselecting a method hides its field but keeps anything entered.";
            }
        };

        contactChoices.forEach(choice => choice.addEventListener("change", updateContactSelection));
        updateContactSelection();

        contactForm.addEventListener("submit", event => {
            event.preventDefault();
            updateContactSelection();
            if (!contactForm.reportValidity()) return;
            $("#intake-status").textContent = "Prototype only — no submission was sent or stored. The Bluehost PHP endpoint and private review queue must be connected before enabling submission.";
        });
    }

    $("#issue-search").addEventListener("input", () => applyFilters());
    $("#type-filter").addEventListener("change", applyFilters);
    $("#status-filter").addEventListener("change", applyFilters);
    fetch(DATA_URL, { credentials: "same-origin" })
        .then(response => { if (!response.ok) throw new Error("Issue register unavailable (" + response.status + ")"); return response.json(); })
        .then(data => {
            renderStats(data);
            renderWorkstreams(data);
            $("#year").textContent = new Date().getFullYear();
            document.documentElement.dataset.issuesLoaded = "true";
        })
        .catch(error => {
            console.error("Issues register:", error);
            $("#workstreams").innerHTML = '<p class="issues-empty">The work register could not be loaded. Check that issues.json is available beside this page.</p>';
            $("#item-count").textContent = "Register unavailable";
        });
}());
