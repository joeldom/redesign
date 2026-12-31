(function() {
    "use strict";
    const DATA_URL = "./data/2026.json";
    const $ = (selector, root = document) => root.querySelector(selector);
    const escapeHTML = value => String(value ? ? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    let data = null;
    let activeChip = "";
    let sameDayOnly = false;
    let detailedMode = false;
    let actualAllMode = false;

    // Chart themes share the site's existing palette tokens where possible.
    // The Signal default is intentionally more saturated than the original pastel array.
    const chartThemes = {
        signal: [
            "var(--chart-color-1)", "var(--chart-color-2)", "var(--chart-color-3)",
            "var(--chart-color-4)", "var(--chart-color-5)", "var(--chart-color-6)",
            "var(--chart-color-7)", "var(--chart-color-8)", "var(--chart-color-9)",
            "var(--chart-color-10)", "var(--chart-color-11)", "var(--chart-color-12)",
            "var(--chart-color-13)"
        ],
        spectrum: ["#1a3acc","#ff6f3f","#14e158","#ab1acc","#ccab1a","#00a6c8","#e02020","#84017e","#648476","#f08a24","#3b82f6","#a3c900","#e34b8d"],
        mono: ["#e0e9fe","#b7c9f7","#91a9ed","#6f8be0","#5270cb","#3e5ab0","#314994","#293c78","#24345f","#1e2b4d","#17223b","#111a2c","#0b111e"]
    };
    let activeChartTheme = "signal";
    let categoryChart = null;
    let monthlyChart = null;
    function chartColors(theme = activeChartTheme) {
        const values = chartThemes[theme] || chartThemes.signal;
        const styles = getComputedStyle($("#wrapped") || document.documentElement);
        return values.map(value => value.startsWith("var(")
            ? (styles.getPropertyValue(value.slice(4, -1)).trim() || "#1a3acc")
            : value);
    }
    function updateChartTheme(theme) {
        activeChartTheme = chartThemes[theme] ? theme : "signal";
        const colors = chartColors();
        if (categoryChart) {
            categoryChart.data.datasets[0].backgroundColor = colors;
            categoryChart.update();
        }
        if (monthlyChart) {
            monthlyChart.data.datasets[0].backgroundColor = colors[0] + "e6";
            monthlyChart.data.datasets[0].hoverBackgroundColor = colors[1];
            monthlyChart.update();
        }
        document.querySelectorAll(".chart-theme-select").forEach(select => {
            select.value = activeChartTheme;
        });
        renderCategoryLegend();
    }
    let chartCategories = [];
    function renderCategoryLegend() {
        const legend = $("#wrapped-category-legend");
        if (!legend) return;
        const colors = chartColors();
        legend.innerHTML = chartCategories.map(([name,count], index) =>
            '<div class="legend-item"><span><span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' +
            colors[index % colors.length] + ';margin-right:8px"></span>' + escapeHTML(name) +
            '</span><strong>' + count.toLocaleString("en-US") + '</strong></div>'
        ).join("");
    }
    function renderWrappedCharts() {
        if (!window.Chart) return;
        const timeline = Array.isArray(data.timeline) ? data.timeline : [];
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const monthCounts = monthNames.map((_, index) => timeline.filter(item => Number(item.month) === index + 1).length);
        const categoryCounts = new Map();
        timeline.forEach(item => {
            const category = item.category || "Uncategorized";
            categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
        });
        chartCategories = [...categoryCounts.entries()].sort((a,b) => b[1] - a[1]);
        const totalNode = $("#category-chart-total");
        if (totalNode) totalNode.textContent = timeline.length.toLocaleString("en-US");
        renderCategoryLegend();
        const busiestIndex = monthCounts.indexOf(Math.max(...monthCounts));
        const busiest = $("#busiest-month-main");
        if (busiest) busiest.textContent = monthCounts[busiestIndex] ? monthNames[busiestIndex] + " · " + monthCounts[busiestIndex] : "—";
        const colors = chartColors();
        const donutCanvas = $("#wrapped-category-doughnut");
        if (donutCanvas) categoryChart = new Chart(donutCanvas, {
            type: "doughnut",
            data: { labels: chartCategories.map(entry => entry[0]), datasets: [{ data: chartCategories.map(entry => entry[1]), backgroundColor: colors, borderColor: "#11151a", borderWidth: 3, hoverOffset: 5 }] },
            options: { responsive: true, maintainAspectRatio: false, cutout: "68%", plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: "#202630", titleColor: "#fff", bodyColor: "#d9deea", padding: 11 }
            } }
        });
        const barCanvas = $("#wrapped-monthly-bar");
        if (barCanvas) monthlyChart = new Chart(barCanvas, {
            type: "bar",
            data: { labels: monthNames, datasets: [{ data: monthCounts, backgroundColor: colors[0] + "e6", hoverBackgroundColor: colors[1], borderRadius: 4, maxBarThickness: 38 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: {
                legend: { display: false },
                tooltip: { backgroundColor: "#202630", titleColor: "#fff", bodyColor: "#d9deea", padding: 11 }
            }, scales: {
                x: { grid: { display: false }, ticks: { color: "#8996b0", maxRotation: 0, autoSkip: false } },
                y: { beginAtZero: true, grid: { color: "rgba(160,170,190,.12)" }, ticks: { color: "#8996b0", precision: 0 } }
            } }
        });
        document.querySelectorAll(".chart-theme-select").forEach(select => {
            select.value = activeChartTheme;
            select.addEventListener("change", () => updateChartTheme(select.value));
        });
    }

    function renderOverview() {
        $("#event-total").textContent = data.timeline.length;
        $("#prompt-total").textContent = data.prompts.length;
        $("#timeline-count").textContent = data.timeline.length + " public markers";
        $("#wrapped-stats").innerHTML = [
            ["12", "Months"],
            [data.timeline.length, "Public markers"],
            [data.categories.length, "Categories"],
            [data.prompts.length, "Memory prompts"]
        ].map(([value, label]) => '<div class="wrapped-stat"><span class="stat-value">' + value +
            '</span><span class="stat-label">' + label + '</span></div>').join("");
        $("#year").textContent = data.meta.year;
    }

    function renderCategoryControls() {
        const select = $("#timeline-category");
        const options = data.categories.map(category => '<option value="' + escapeHTML(category.label) + '">' +
            escapeHTML(category.label) + '</option>').join("");
        select.insertAdjacentHTML("beforeend", options);
        $("#category-chips").innerHTML = '<button class="category-chip" type="button" data-category="" aria-pressed="true">All</button>' +
            '<button class="category-chip category-chip--utility" type="button" data-action="actual-all" aria-pressed="false">Actual All</button>' +
            data.categories.map(category => '<button class="category-chip" type="button" data-category="' + escapeHTML(category.label) +
                '" aria-pressed="false">' + escapeHTML(category.label) + '</button>').join("") +
            '<button class="category-chip category-chip--utility" type="button" data-action="same-day" aria-pressed="false">Same Day</button>' +
            '<button class="category-chip category-chip--utility" type="button" data-action="detailed" aria-pressed="false">Detailed</button>';
    }

    function linksMarkup(links) {
        if (!links || !links.length) return "";
        return '<div class="wrapped-links">' + links.map(link =>
            '<a href="' + escapeHTML(link.url) + '" target="_blank" rel="noopener noreferrer">' +
            escapeHTML(link.label) + ' ↗</a>'
        ).join("") + '</div>';
    }

    function safeHttpsURL(value) {
        try {
            const url = new URL(value, window.location.href);
            return url.protocol === "https:" ? url.href : "";
        } catch (_) {
            return "";
        }
    }

    function youtubeVideoId(src) {
        try {
            const url = new URL(src);
            if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] || "";
            if (/(^|\.)youtube\.com$/.test(url.hostname)) {
                if (url.pathname === "/watch") return url.searchParams.get("v") || "";
                const match = url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/);
                return match ? match[1] : "";
            }
        } catch (_) {}
        return "";
    }

    function tweetId(src) {
        try {
            const url = new URL(src);
            if (!/(^|\.)(x|twitter)\.com$/.test(url.hostname)) return "";
            const match = url.pathname.match(/\/status\/(\d+)/);
            return match ? match[1] : "";
        } catch (_) { return ""; }
    }

    function mediaItemMarkup(media) {
        const type = String(media.type || "").toLowerCase();
        const src = safeHttpsURL(media.src);
        if (!src) return "";
        const caption = media.caption ? '<figcaption>' + escapeHTML(media.caption) + '</figcaption>' : "";
        const alt = escapeHTML(media.alt || media.title || "Wrapped media");
        let content = "";

        if (type === "tweet" || type === "twitter" || type === "x") {
            const id = tweetId(src);
            if (!id) return "";
            content = '<div class="wrapped-media-frame wrapped-media-tweet"><iframe src="https://platform.twitter.com/embed/Tweet.html?id=' +
                encodeURIComponent(id) + '&theme=dark&dnt=true" title="' + escapeHTML(media.title || "Embedded post on X") +
                '" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
        } else if (type === "tweet-embed") {
            const postUrl = safeHttpsURL(media.sourceUrl || src);
            if (!postUrl) return "";
            content = '<div class="wrapped-x-embed"><blockquote class="twitter-tweet" data-theme="dark"><p lang="en" dir="ltr">' +
                escapeHTML(media.text || "") + '</p>&mdash; ' + escapeHTML(media.author || "Original poster") +
                ' <a href="' + escapeHTML(postUrl) + '">' + escapeHTML(media.dateLabel || "Original post") +
                '</a></blockquote></div>';
        } else if (type === "youtube" || type === "video") {
            const id = youtubeVideoId(src);
            if (!id) return "";
            content = '<div class="wrapped-media-frame wrapped-media-video"><iframe src="https://www.youtube-nocookie.com/embed/' +
                encodeURIComponent(id) + '" title="' + escapeHTML(media.title || "YouTube video") +
                '" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>';
        } else if (type === "image" || type === "gif" || type === "emote") {
            content = '<img class="wrapped-media-image" src="' + escapeHTML(src) + '" alt="' + alt +
                '" loading="lazy" decoding="async">';
        } else {
            return "";
        }

        const sourceLink = media.sourceUrl ? safeHttpsURL(media.sourceUrl) :
            ((type === "tweet" || type === "twitter" || type === "x") ? src : "");
        return '<figure class="wrapped-media-item">' + content + caption +
            (sourceLink ? '<a class="wrapped-media-source" href="' + escapeHTML(sourceLink) +
                '" target="_blank" rel="noopener noreferrer">Open original ↗</a>' : "") + '</figure>';
    }

    function mediaMarkup(media) {
        if (!media || !Array.isArray(media.items)) return "";
        const items = media.items.map(mediaItemMarkup).filter(Boolean);
        if (!items.length) return "";
        return '<div class="wrapped-media-grid">' + items.join("") + '</div>';
    }

    function loadXEmbeds() {
        if (!$("#timeline-items .wrapped-x-embed")) return;
        if (window.twttr && window.twttr.widgets) {
            window.twttr.widgets.load($("#timeline-items"));
            return;
        }
        if (document.querySelector('script[data-wrapped-x-widgets]')) return;
        const script = document.createElement("script");
        script.src = "https://platform.x.com/widgets.js";
        script.async = true;
        script.charset = "utf-8";
        script.dataset.wrappedXWidgets = "true";
        document.head.appendChild(script);
    }

    function timelineCard(item, side, expanded) {
        const detailId = "wrapped-detail-" + escapeHTML(item.id);
        side = side || "right";

        // EXPERIMENTAL: reverse the date/type reading order on left-side cards.
        // This is intentionally isolated so the staggered left/right treatment
        // can be reverted independently if it feels awkward in the timeline.
        // The year is omitted because this timeline is specifically for 2026.
        const dateParts = String(item.dateLabel).split(" · ").filter(part => !/^2026$/.test(part.trim()));
        const dateMetadata = side === "left"
            ? ['<span class="wrapped-kind">' + escapeHTML(item.type) + '</span>', ...dateParts.slice().reverse().map(escapeHTML)].join(" · ")
            : [...dateParts.map(escapeHTML), '<span class="wrapped-kind">' + escapeHTML(item.type) + '</span>'].join(" · ");

        const tags = (item.tags || []).map(tag => '<span class="wrapped-tag">' + escapeHTML(tag) + '</span>').join("");
        const originTag = '<span class="wrapped-tag wrapped-origin wrapped-origin--' +
            escapeHTML(item.origin || "generated") + '">' +
            (item.origin === "curated" ? "Curated" : "Generated") + '</span>';
        const metadataTags = [tags, originTag].filter(Boolean).join("");
        const media = mediaMarkup(item.media);
        const detailContent = (item.detail ? '<p>' + escapeHTML(item.detail) + '</p>' : '') +
            media + linksMarkup(item.links);
        const hasExpandableContent = Boolean(detailContent);
        const detail = hasExpandableContent ? '<button class="wrapped-context-dot" type="button" aria-label="' +
            (expanded ? "Close context for " : "Open context for ") + escapeHTML(item.title) +
            '" title="Toggle item context" aria-expanded="' + String(Boolean(expanded)) + '" aria-controls="' +
            detailId + '" data-detail="' + escapeHTML(item.id) + '"><span aria-hidden="true"></span></button>' +
            '<button class="wrapped-detail-toggle" type="button" aria-expanded="' + String(Boolean(expanded)) +
            '" aria-controls="' + detailId + '" data-detail="' + escapeHTML(item.id) + '">' +
            (expanded ? "Less context" : "More context") + '</button>' +
            '<div class="wrapped-detail" id="' + detailId + '"' + (expanded ? '' : ' hidden') + '>' + detailContent + '</div>' : '';
        return '<article class="timeline__item timeline__item--' + side + '" data-category="' + escapeHTML(item.category) +
            '" data-month="' + item.month + '" data-search="' + escapeHTML([item.title,item.summary,item.category,...(item.tags || [])].join(" ").toLowerCase()) + '">' +
            '<div class="grid-post"><p class="grid-post__date">' + dateMetadata + '</p><h3 class="grid-post__title">' +
            escapeHTML(item.title) + '</h3><div class="grid-post__content">' + escapeHTML(item.summary) +
            '</div><div class="grid-post__metadata">' + metadataTags + '</div>' + detail + '</div></article>';
    }

    function renderTimeline() {
        const query = $("#timeline-search").value.trim().toLowerCase();
        const category = activeChip || $("#timeline-category").value;
        const actualAll = actualAllMode;
        const month = $("#timeline-month").value;
        const sameDayCounts = new Map();
        data.timeline.forEach(item => sameDayCounts.set(item.date, (sameDayCounts.get(item.date) || 0) + 1));
        const orderedTimeline = [...data.timeline].sort((a, b) =>
            String(a.date || "9999").localeCompare(String(b.date || "9999"))
        );
        const visible = orderedTimeline.filter(item =>
            (actualAll || !(item.tags || []).some(tag => String(tag).toLowerCase() === "nsfw")) &&
            (!query || [item.title, item.summary, item.category, ...(item.tags || [])].join(" ").toLowerCase().includes(query)) &&
            (!category || item.category === category) &&
            (!month || String(item.month) === month) &&
            (!sameDayOnly || (sameDayCounts.get(item.date) || 0) > 1)
        );

        $("#category-chips [data-action='same-day']").setAttribute("aria-pressed", String(sameDayOnly));
        $("#category-chips [data-action='detailed']").setAttribute("aria-pressed", String(detailedMode));
        $("#category-chips [data-action='actual-all']").setAttribute("aria-pressed", String(actualAllMode));
        $("#category-chips").querySelectorAll("[data-category]").forEach(chip =>
            chip.setAttribute("aria-pressed", String(chip.dataset.category === category))
        );

        if (!visible.length) {
            $("#timeline-items").innerHTML = '<p class="timeline-empty">No moments match those filters. Try another category or clear the search.</p>';
            $("#timeline-filter-count").textContent = "0 shown";
            return;
        }

        // Use the Style Guide's native timeline structure: month divider, then
        // sequential alternating items. The stylesheet owns the axis, dots and sides.
        let html = "";
        let currentMonth = null;
        visible.forEach((item, index) => {
            if (item.month !== currentMonth) {
                currentMonth = item.month;
                html += '<div class="timeline__divider timeline__divider--month"><div class="timeline__divider_content">' +
                    monthNames[currentMonth - 1] + '</div></div>';
            }
            html += timelineCard(item, index % 2 === 0 ? "right" : "left", detailedMode);
        });

        $("#timeline-items").innerHTML = html;
        loadXEmbeds();
        $("#timeline-filter-count").textContent = visible.length + " of " + data.timeline.length + " shown";
    }

    function renderCollections() {
        $("#collection-grid").innerHTML = data.categories.map(category => {
            const count = data.timeline.filter(item => item.category === category.label).length;
            return '<article class="collection-card"><span class="collection-kicker">Collection / ' +
                escapeHTML(category.id) + '</span><h3>' + escapeHTML(category.label) + '</h3><p>' +
                escapeHTML(category.description) + '</p><span class="collection-count">' +
                count + ' public markers · personal items to collect</span></article>';
        }).join("");
        $("#prompt-grid").innerHTML = data.prompts.map(prompt =>
            '<article class="prompt-card"><span class="collection-kicker">' + escapeHTML(prompt.category) +
            ' / ' + escapeHTML(prompt.type) + '</span><h3>' + escapeHTML(prompt.title) +
            '</h3><p>' + escapeHTML(prompt.description) + '</p></article>'
        ).join("");
    }

    function toggleTimelineContext(article) {
        if (!article) return;
        const panel = article.querySelector(".wrapped-detail");
        if (!panel) return;
        const nextExpanded = panel.hidden;
        panel.hidden = !nextExpanded;
        article.querySelectorAll("[data-detail]").forEach(control => {
            control.setAttribute("aria-expanded", String(nextExpanded));
            if (control.classList.contains("wrapped-context-dot")) {
                control.setAttribute("aria-label", (nextExpanded ? "Close context for " : "Open context for ") +
                    article.querySelector(".grid-post__title").textContent);
            } else {
                control.textContent = nextExpanded ? "Less context" : "More context";
            }
        });
    }

    $("#timeline-items").addEventListener("click", event => {
        const card = event.target.closest(".grid-post");
        if (!card) return;
        // Let links and embedded media controls keep their native behavior.
        if (event.target.closest("a, iframe, input, select, textarea, video, audio")) return;
        const article = card.closest(".timeline__item");
        if (!article || !article.querySelector(".wrapped-detail")) return;
        toggleTimelineContext(article);
    });
    $("#category-chips").addEventListener("click", event => {
        const button = event.target.closest("[data-category], [data-action]");
        if (!button) return;
        if (button.dataset.action === "same-day") {
            sameDayOnly = !sameDayOnly;
            renderTimeline();
            return;
        }
        if (button.dataset.action === "detailed") {
            detailedMode = !detailedMode;
            renderTimeline();
            return;
        }
        if (button.dataset.action === "actual-all") {
            actualAllMode = !actualAllMode;
            renderTimeline();
            return;
        }
        activeChip = button.dataset.category;
        $("#timeline-category").value = activeChip;
        $("#category-chips").querySelectorAll("[data-category]").forEach(chip =>
            chip.setAttribute("aria-pressed", String(chip === button))
        );
        renderTimeline();
    });
    $("#timeline-category").addEventListener("change", () => {
        activeChip = $("#timeline-category").value;
        $("#category-chips").querySelectorAll("[data-category]").forEach(chip =>
            chip.setAttribute("aria-pressed", String(chip.dataset.category === activeChip))
        );
        renderTimeline();
    });
    $("#timeline-search").addEventListener("input", renderTimeline);
    $("#timeline-month").addEventListener("change", renderTimeline);


    document.querySelectorAll(".discord-game-card--expandable").forEach(card => {
        const details = card.querySelector(".discord-game-details");
        if (!details) return;
        card.addEventListener("click", event => {
            if (event.target.closest("a, summary")) return;
            details.open = !details.open;
        });
        card.addEventListener("keydown", event => {
            if (event.target !== card || (event.key !== "Enter" && event.key !== " ")) return;
            event.preventDefault();
            details.open = !details.open;
        });
    });

    fetch(DATA_URL, { credentials: "same-origin" })
        .then(response => { if (!response.ok) throw new Error("Wrapped data unavailable (" + response.status + ")"); return response.json(); })
        .then(payload => {
            data = payload;
            renderOverview();
            renderWrappedCharts();
            renderCategoryControls();
            renderTimeline();
            renderCollections();
            document.documentElement.dataset.wrappedLoaded = "true";
        })
        .catch(error => {
            console.error("2026 Wrapped:", error);
            $("#timeline-items").innerHTML = '<p class="timeline-empty">The 2026 data could not be loaded. Check that data/2026.json is available beside this page.</p>';
            $("#timeline-count").textContent = "Data unavailable";
        });
}());