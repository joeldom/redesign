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
        $("#item-count").textContent = items.length + " tracked items";
        $("#updated-label").textContent = data.meta.label || "Working draft";
    }
    function itemMarkup(item) {
        const versions = item.versions?.length ? '<div class="version-row" aria-label="Available versions">' +
            item.versions.map((version,index) => '<span class="version-tag' + (index === item.versions.length - 1 ? ' version-latest' : '') + '">' +
                escapeHTML(version) + (index === item.versions.length - 1 ? ' · latest listed' : '') + '</span>').join("") + '</div>' : "";
        const severity = item.severity ? '<span class="severity-tag">' + escapeHTML(item.severity) + '</span>' : "";
        const links = linkMarkup(item.links);
        const tags = (item.tags || []).map(tag => '<span class="work-tag">' + escapeHTML(tag) + '</span>').join("");
        const searchable = [item.title,item.description,item.type,item.stage,...(item.tags || [])].join(" ").toLowerCase();
        return '<article class="work-item" data-type="' + escapeHTML(item.type) + '" data-stage="' + escapeHTML(item.stage) +
            '" data-search="' + escapeHTML(searchable) + '"><div class="work-item-main"><div class="work-item-title-row"><h4>' +
            escapeHTML(item.title) + '</h4><span class="work-tag">' + escapeHTML(item.type) + '</span></div><p>' +
            escapeHTML(item.description) + '</p>' + versions + (links ? '<div class="work-item-links">' + links + '</div>' : '') +
            '</div><div class="work-item-meta"><span class="priority-tag priority-p' + item.priority + '">' +
            priorityLabel(item.priority) + '</span><span class="stage-tag stage-' + escapeHTML(item.stage) + '">' +
            stageLabel(item.stage) + '</span>' + severity + tags + '</div></article>';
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
    function applyFilters() {
        const query = $("#issue-search").value.trim().toLowerCase();
        const type = $("#type-filter").value;
        const stage = $("#status-filter").value;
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
        $("#filter-count").textContent = visible + " items shown";
    }
    $("#issue-search").addEventListener("input", applyFilters);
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
