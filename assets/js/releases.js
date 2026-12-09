/* GitHub Releases discovery. Every displayed installer URL is validated. */
(function () {
  "use strict";

  const CONFIG = window.NEXUS_CONFIG || {};
  const REPO = CONFIG.releasesRepo || "asoala3/NEXUS-Website";
  const API = "https://api.github.com/repos/" + REPO + "/releases?per_page=20";
  const CACHE_KEY = "nexus.releases.v1." + REPO;
  const CACHE_TTL = 10 * 60 * 1000;
  const WINDOWS_EXT = [".msi", ".zip", ".exe"];
  /* Setup EXE is the preferred download; ZIP stays supported as a fallback. */
  const SETUP_NAME = /(setup|installer)/i;

  function assetRank(asset) {
    const name = String(asset.name || "").toLowerCase();
    if (name.endsWith(".exe")) return SETUP_NAME.test(name) ? 4 : 2;
    if (name.endsWith(".msi")) return 3;
    if (name.endsWith(".zip")) return 1;
    return 0;
  }

  let state = { status: "loading", releases: [], error: null };
  let controller = null;

  function t(key, vars) {
    return window.NEXUS ? window.NEXUS.t(key, vars) : key;
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function formatDate(value) {
    return window.NEXUS ? window.NEXUS.formatDate(value) : String(value || "");
  }

  function formatBytes(value) {
    return window.NEXUS ? window.NEXUS.formatBytes(value) : String(value || "");
  }

  function stableReleases(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter((release) => release && !release.draft && !release.prerelease);
  }

  function trustedURL(url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") return false;
      if (parsed.hostname !== "github.com") return false;
      return parsed.pathname.startsWith("/" + REPO + "/releases/download/");
    } catch (_) {
      return false;
    }
  }

  function pickAsset(release) {
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const candidates = assets
      .filter((asset) => {
        const name = String(asset.name || "").toLowerCase();
        return WINDOWS_EXT.some((ext) => name.endsWith(ext)) && Number(asset.size) > 0;
      })
      .filter((asset) => trustedURL(asset.browser_download_url))
      .sort((a, b) => {
        const rank = assetRank(b) - assetRank(a);
        return rank !== 0 ? rank : Number(b.size) - Number(a.size);
      });
    return candidates[0] || null;
  }

  function checksumFor(release, asset) {
    if (!asset) return null;
    if (typeof asset.digest === "string") {
      const match = asset.digest.match(/^sha256:([0-9a-f]{64})$/i);
      if (match) return match[1].toLowerCase();
    }
    const body = String(release.body || "");
    const escapedName = asset.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp("([0-9a-f]{64})\\s+\\*?" + escapedName, "i"),
      new RegExp(escapedName + "\\s+([0-9a-f]{64})", "i"),
      /sha-?256[^0-9a-f]{0,12}([0-9a-f]{64})/i
    ];
    for (const pattern of patterns) {
      const match = body.match(pattern);
      if (match) return match[1].toLowerCase();
    }
    return null;
  }

  function renderNotes(markdown) {
    let text = String(markdown || "").replace(/\r\n/g, "\n").trim();
    if (!text) return "";
    if (text.length > 8000) text = text.slice(0, 8000) + "\n…";
    const lines = text.split("\n");
    const output = [];
    let inList = false;
    const closeList = () => { if (inList) { output.push("</ul>"); inList = false; } };
    const inline = (value) =>
      escapeHTML(value)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (match, label, href) => {
          if (!trustedURL(href) && !href.startsWith("https://github.com/")) return label;
          return '<a href="' + escapeHTML(href) + '" rel="noopener noreferrer" target="_blank">' + escapeHTML(label) + "</a>";
        });

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { closeList(); continue; }
      if (/^#{2,4}\s+/.test(line)) {
        closeList();
        output.push("<h4>" + inline(line.replace(/^#{2,4}\s+/, "")) + "</h4>");
      } else if (/^[-*]\s+/.test(line)) {
        if (!inList) { output.push("<ul>"); inList = true; }
        output.push("<li>" + inline(line.replace(/^[-*]\s+/, "")) + "</li>");
      } else {
        closeList();
        output.push("<p>" + inline(line) + "</p>");
      }
    }
    closeList();
    return output.join("");
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.releases)) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function writeCache(releases) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), releases }));
    } catch (_) {}
  }

  async function load(force) {
    if (controller) controller.abort();
    controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    state = { status: "loading", releases: state.releases || [], error: null };
    paint();

    const cached = readCache();
    if (!force && cached && Date.now() - cached.at < CACHE_TTL) {
      state = { status: "ready", releases: stableReleases(cached.releases), error: null };
      paint();
      clearTimeout(timer);
      return;
    }

    try {
      const response = await fetch(API, {
        signal: controller.signal,
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store"
      });
      if (response.status === 404) {
        // Repository not public yet, or no releases published.
        state = { status: "empty", releases: [], error: null };
        paint();
        return;
      }
      if (response.status === 403 || response.status === 429) {
        throw new Error("rate_limited");
      }
      if (!response.ok) throw new Error("http_" + response.status);
      const payload = await response.json();
      const releases = stableReleases(payload);
      writeCache(Array.isArray(payload) ? payload : []);
      state = { status: releases.length ? "ready" : "empty", releases, error: null };
      paint();
    } catch (error) {
      const stale = readCache();
      if (stale) {
        const releases = stableReleases(stale.releases);
        if (releases.length) {
          state = { status: "ready", releases, error: null };
          paint();
          return;
        }
      }
      state = { status: "error", releases: [], error: error && error.name === "AbortError" ? "timeout" : "network" };
      paint();
    } finally {
      clearTimeout(timer);
    }
  }

  function releaseViewModel(release) {
    const asset = pickAsset(release);
    return {
      tag: release.tag_name || release.name || "release",
      name: release.name || release.tag_name || "Release",
      date: release.published_at,
      url: release.html_url,
      body: release.body || "",
      asset,
      checksum: checksumFor(release, asset)
    };
  }

  function actionFor(view) {
    if (view.asset) {
      return '<a class="btn btn-primary" href="' + escapeHTML(view.asset.browser_download_url) + '" rel="noopener">' +
        '<span class="icon" data-icon="download"></span>' + escapeHTML(t("common.downloadForWindows")) + "</a>";
    }
    return '<span class="btn btn-secondary" aria-disabled="true">' + escapeHTML(t("downloads.noAsset")) + "</span>";
  }

  function checksumBlock(view) {
    if (!view.checksum) {
      return '<div class="checksum"><span>' + escapeHTML(t("common.checksum")) + ":</span><span>" +
        escapeHTML(t("common.checksumUnavailable")) + "</span></div>";
    }
    return '<div class="checksum"><span>' + escapeHTML(t("common.checksum")) + ":</span>" +
      '<code data-checksum>' + escapeHTML(view.checksum) + "</code>" +
      '<button class="copy-btn" type="button" data-copy-checksum="' + escapeHTML(view.checksum) + '">' +
      escapeHTML(t("common.copy")) + "</button></div>";
  }

  function latestHTML(views) {
    const view = views[0];
    const size = view.asset ? formatBytes(view.asset.size) : t("common.notAvailable");
    return (
      '<div class="release-top">' +
        '<div class="release-title">' +
          '<img src="assets/img/logo.png" alt="" width="46" height="46">' +
          "<div><h2>" + escapeHTML(view.tag) + "</h2>" +
          '<div class="sub">' + escapeHTML(t("common.latest")) + " · " + escapeHTML(t("common.windows")) + "</div></div>" +
        "</div>" +
        '<span class="pill">' + escapeHTML(t("common.latest")) + "</span>" +
      "</div>" +
      '<div class="release-meta">' +
        '<div class="meta-cell"><div class="k">' + escapeHTML(t("common.version")) + '</div><div class="v">' + escapeHTML(view.tag) + "</div></div>" +
        '<div class="meta-cell"><div class="k">' + escapeHTML(t("common.date")) + '</div><div class="v">' + escapeHTML(formatDate(view.date)) + "</div></div>" +
        '<div class="meta-cell"><div class="k">' + escapeHTML(t("common.fileSize")) + '</div><div class="v">' + escapeHTML(size) + "</div></div>" +
        '<div class="meta-cell"><div class="k">' + escapeHTML(t("common.windows")) + '</div><div class="v">' + escapeHTML(view.asset ? view.asset.name : t("downloads.noAsset")) + "</div></div>" +
      "</div>" +
      '<div class="release-download">' + actionFor(view) +
        '<a class="btn btn-ghost btn-sm" href="' + escapeHTML(view.url) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHTML(t("common.openReleases")) + '<span class="icon icon-arrow" data-icon="external"></span></a>' +
      "</div>" +
      checksumBlock(view) +
      (view.body ? '<div class="release-notes"><h3>' + escapeHTML(t("common.releaseNotes")) + '</h3><div class="notes-body">' + renderNotes(view.body) + "</div></div>" : "") +
      ""
    );
  }

  function stateBox(kind) {
    if (kind === "loading") {
      return '<div class="loading-lines" aria-label="' + escapeHTML(t("common.loading")) + '">' +
        '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>';
    }
    if (kind === "error") {
      return '<div class="state-box">' +
        '<span class="icon-box"><span class="icon" data-icon="alert"></span></span>' +
        "<h2>" + escapeHTML(t("common.releaseErrorTitle")) + "</h2>" +
        "<p>" + escapeHTML(t("common.releaseErrorBody")) + "</p>" +
        '<div class="hero-actions"><button class="btn btn-secondary" type="button" data-release-retry>' +
        escapeHTML(t("common.retry")) + "</button></div></div>";
    }
    return '<div class="state-box">' +
      '<span class="icon-box"><span class="icon" data-icon="clock"></span></span>' +
      "<h2>" + escapeHTML(t("common.noReleaseTitle")) + "</h2>" +
      "<p>" + escapeHTML(t("common.noReleaseBody")) + "</p>" +
      '<div class="hero-actions">' +
      '<a class="btn btn-discord" data-discord href="' + escapeHTML(CONFIG.discordInvite || "#") + '" target="_blank" rel="noopener noreferrer">' +
      '<span class="icon" data-icon="discord"></span>' + escapeHTML(t("common.joinDiscord")) + "</a>" +
      '<a class="btn btn-ghost" href="docs.html"><span class="icon" data-icon="book"></span>' +
      escapeHTML(t("common.readDocs")) + "</a></div></div>";
  }

  function previousHTML(views) {
    return views.slice(1).map((view, index) => {
      const size = view.asset ? formatBytes(view.asset.size) : t("common.notAvailable");
      return (
        "<details class=\"release-row\"" + (index === 0 ? "" : "") + ">" +
          "<summary>" +
            '<span class="tag">' + escapeHTML(view.tag) + "</span>" +
            '<span class="date">' + escapeHTML(formatDate(view.date)) + "</span>" +
            '<span class="size">' + escapeHTML(size) + "</span>" +
          "</summary>" +
          '<div class="body">' +
            (view.body ? '<div class="notes-body">' + renderNotes(view.body) + "</div>" : "") +
            checksumBlock(view) +
            '<div class="release-download">' +
              '<a class="btn btn-secondary btn-sm" href="' + escapeHTML(view.asset ? view.asset.browser_download_url : view.url) + '" rel="noopener"' +
              (view.asset ? "" : ' target="_blank"') + ">" +
              '<span class="icon" data-icon="download"></span>' + escapeHTML(t("common.downloadForWindows")) + "</a>" +
              '<a class="btn btn-ghost btn-sm" href="' + escapeHTML(view.url) + '" target="_blank" rel="noopener noreferrer">' +
              escapeHTML(t("common.openReleases")) + "</a>" +
            "</div>" +
          "</div>" +
        "</details>"
      );
    }).join("");
  }

  function changelogHTML(views) {
    return views.map((view) =>
      '<details class="release-row">' +
        "<summary>" +
          '<span class="tag">' + escapeHTML(view.tag) + "</span>" +
          '<span class="date">' + escapeHTML(formatDate(view.date)) + "</span>" +
          '<span class="size">' + escapeHTML(view.asset ? formatBytes(view.asset.size) : "") + "</span>" +
        "</summary>" +
        '<div class="body"><div class="notes-body">' +
          (view.body ? renderNotes(view.body) : "<p>" + escapeHTML(t("common.notAvailable")) + "</p>") +
        "</div></div>" +
      "</details>"
    ).join("");
  }

  function paint() {
    const views = state.releases.map(releaseViewModel);

    const latest = document.getElementById("latest-release");
    if (latest) {
      latest.setAttribute("data-release-state", state.status);
      if (state.status === "ready") latest.innerHTML = latestHTML(views);
      else latest.innerHTML = stateBox(state.status);
      if (window.NEXUS && window.NEXUS.injectIcons) window.NEXUS.injectIcons();
    }

    const previous = document.getElementById("previous-releases");
    if (previous) {
      if (state.status === "ready" && views.length > 1) {
        previous.innerHTML = previousHTML(views);
      } else if (state.status === "ready") {
        previous.innerHTML = '<p class="muted small">' + escapeHTML(t("common.notAvailable")) + "</p>";
      } else {
        previous.innerHTML = "";
      }
    }

    const changelog = document.getElementById("changelog-list");
    if (changelog) {
      changelog.innerHTML = state.status === "ready" && views.length
        ? changelogHTML(views)
        : state.status === "loading" ? stateBox("loading") : "";
    }

    document.querySelectorAll("[data-release-version]").forEach((el) => {
      if (state.status === "loading") el.textContent = "…";
      else el.textContent = state.status === "ready" && views.length ? views[0].tag : t("common.comingSoon");
    });
    document.querySelectorAll("[data-release-history]").forEach((el) => {
      if (state.status === "ready" && views.length > 1) el.removeAttribute("hidden");
      else el.setAttribute("hidden", "");
    });
    document.querySelectorAll("[data-release-date]").forEach((el) => {
      el.textContent = state.status === "ready" && views.length ? formatDate(views[0].date) : t("common.windows");
    });
    document.querySelectorAll("[data-release-cta]").forEach((el) => {
      if (state.status === "ready" && views.length && views[0].asset) {
        el.setAttribute("href", views[0].asset.browser_download_url);
        el.removeAttribute("target");
        el.setAttribute("rel", "noopener");
      } else {
        el.setAttribute("href", "downloads.html");
      }
    });
  }

  document.addEventListener("click", (event) => {
    const retry = event.target.closest("[data-release-retry]");
    if (retry) { load(true); return; }
    const copy = event.target.closest("[data-copy-checksum]");
    if (copy) {
      const value = copy.getAttribute("data-copy-checksum") || "";
      const done = () => {
        const old = copy.textContent;
        copy.textContent = t("common.copied");
        setTimeout(() => { copy.textContent = old; }, 1600);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(value).then(done).catch(done);
      } else {
        done();
      }
    }
  });

  document.addEventListener("nexus:langchange", paint);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => load(false));
  } else {
    load(false);
  }

  window.NEXUS_RELEASES = { reload: () => load(true), trustedURL };
})();
