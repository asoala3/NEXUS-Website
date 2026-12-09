/* NEXUS website runtime: language, icons, navigation, reveal. */
(function () {
  "use strict";

  const CONFIG = window.NEXUS_CONFIG || {};
  const DICT = window.NEXUS_I18N || { en: {}, ar: {} };
  const STORAGE_KEY = "nexus.lang";
  const SUPPORTED = ["en", "ar"];
  const params = new URLSearchParams(window.location.search);

  const ICONS = {
    download: '<path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5"/><path d="M4.5 17.5V19a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-1.5"/>',
    arrow: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 6.8"/>',
    bolt: '<path d="M13.2 2.5 4.8 13.2h6.1l-1.4 8.3 8.7-11h-6.2z"/>',
    gauge: '<path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0"/><path d="m12 13 3.6-3.6"/><circle cx="12" cy="13.4" r="1.4"/>',
    chip: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3"/>',
    memory: '<rect x="3.5" y="7" width="17" height="10" rx="2"/><path d="M7 17v3M12 17v3M17 17v3M7.5 10.5h2M11 10.5h2M14.5 10.5h2"/>',
    disk: '<ellipse cx="12" cy="6.5" rx="7.5" ry="3"/><path d="M4.5 6.5v11c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-11"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>',
    network: '<path d="M4 18h16M7 18v-4M12 18v-7M17 18V8"/><path d="m14.5 5.5 2.5-2.5 2.5 2.5M17 3v6"/>',
    gamepad: '<path d="M7.5 8h9a4.5 4.5 0 0 1 4.3 5.8l-.7 2.3a2.7 2.7 0 0 1-4.6 1l-1.4-1.6H9.9l-1.4 1.6a2.7 2.7 0 0 1-4.6-1l-.7-2.3A4.5 4.5 0 0 1 7.5 8Z"/><path d="M7.5 11v3M6 12.5h3M16 11.5h.01M18 13.5h.01"/>',
    rocket: '<path d="M12 3c3.5 1.5 5.5 4.7 5.5 8.3 0 2.2-.9 4.3-2.5 5.9L12 21l-3-3.8a8.4 8.4 0 0 1-2.5-5.9C6.5 7.7 8.5 4.5 12 3Z"/><circle cx="12" cy="10" r="1.7"/><path d="M7.5 17.5 5 20M16.5 17.5 19 20"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.1 2.8 7.6 7 9.5 4.2-1.9 7-5.4 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    chart: '<path d="M4 4v16h16"/><path d="m7 15 3.5-4 3 2.5L18 8"/>',
    layers: '<path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    wand: '<path d="m4 20 10-10M13 4l1.2 2.8L17 8l-2.8 1.2L13 12l-1.2-2.8L9 8l2.8-1.2zM18.5 13l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z"/>',
    lock: '<rect x="5.5" y="10" width="13" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>',
    refresh: '<path d="M19.5 8A8 8 0 1 0 20 14"/><path d="M20 3v5h-5"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
    book: '<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v15H7a2.5 2.5 0 0 0-2.5 2.5z"/><path d="M4.5 5.5v15M8 7.5h8M8 11h6"/>',
    message: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.6a8.5 8.5 0 1 1 15.6-4.4Z"/><path d="M8 10.5h8M8 14h5"/>',
    alert: '<path d="M12 3.5 21 20H3z"/><path d="M12 9v5M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    windows: '<path d="M4 6.5 11 5v6H4zM13 4.7 20 3.5V11h-7zM4 13h7v6L4 17.5zM13 13h7v7.5L13 19.3z"/>',
    spark: '<path d="m12 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M19 3v3M20.5 4.5h-3"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    discord: '<path fill="currentColor" stroke="none" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.2a18.3 18.3 0 0 0-5.5 0L8.7 3a19.7 19.7 0 0 0-4.9 1.5C.7 9 0 13.6.4 18a19.9 19.9 0 0 0 6 3c.5-.6.9-1.3 1.2-2a12.8 12.8 0 0 1-1.9-.9l.4-.3a14.2 14.2 0 0 0 12 0l.3.3c-.6.4-1.2.7-1.9.9.4.7.8 1.4 1.2 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.4-13.6ZM8.3 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.5 2.2-2.5 2.2 1.1 2.2 2.5-1 2.4-2.2 2.4Zm7.4 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.5 2.2-2.5 2.2 1.1 2.2 2.5-1 2.4-2.2 2.4Z"/>',
    github: '<path fill="currentColor" stroke="none" d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1 1.6 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5A3.9 3.9 0 0 1 6.8 8c-.1-.3-.5-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .6 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"/>'
  };

  function resolveLang() {
    const query = params.get("lang");
    if (query && SUPPORTED.includes(query)) return query;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && SUPPORTED.includes(saved)) return saved;
    } catch (_) {}
    return "en";
  }

  let lang = resolveLang();

  function t(key, vars) {
    const table = DICT[lang] || DICT.en;
    let value = table[key];
    if (value === undefined) value = (DICT.en || {})[key];
    if (value === undefined) return key;
    if (vars) {
      for (const name of Object.keys(vars)) {
        value = value.replaceAll("{" + name + "}", String(vars[name]));
      }
    }
    return value;
  }

  function applyDirection() {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      const active = btn.getAttribute("data-lang-btn") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function applyTranslations() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const value = t(key);
      if (value !== key) el.textContent = value;
    });
    document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      const spec = el.getAttribute("data-i18n-attr");
      spec.split(";").forEach((pair) => {
        const [attr, key] = pair.split(":").map((part) => part.trim());
        if (attr && key) el.setAttribute(attr, t(key));
      });
    });

    const page = document.body.getAttribute("data-page");
    if (page) {
      const title = t("meta." + page + ".title");
      const desc = t("meta." + page + ".desc");
      if (title) document.title = title;
      const meta = document.querySelector('meta[name="description"]');
      if (meta && desc) meta.setAttribute("content", desc);
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle && title) ogTitle.setAttribute("content", title);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc && desc) ogDesc.setAttribute("content", desc);
      const twTitle = document.querySelector('meta[name="twitter:title"]');
      if (twTitle && title) twTitle.setAttribute("content", title);
      const twDesc = document.querySelector('meta[name="twitter:description"]');
      if (twDesc && desc) twDesc.setAttribute("content", desc);
      document.querySelectorAll("[data-page-title]").forEach((el) => {
        el.textContent = title || el.textContent;
      });
    }
  }

  function setLang(next, persist) {
    if (!SUPPORTED.includes(next)) return;
    lang = next;
    if (persist !== false) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch (_) {}
    }
    applyDirection();
    applyTranslations();
    document.dispatchEvent(new CustomEvent("nexus:langchange", { detail: { lang } }));
  }

  function injectIcons() {
    document.querySelectorAll("[data-icon]").forEach((el) => {
      const name = el.getAttribute("data-icon");
      const body = ICONS[name];
      if (!body) return;
      const filled = name === "discord" || name === "github" || name === "windows";
      el.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" ' +
        (filled
          ? 'fill="none"'
          : 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"') +
        ">" + body + "</svg>";
    });
  }

  function wireNav() {
    const toggle = document.querySelector("[data-nav-toggle]");
    const links = document.querySelector("[data-nav-links]");
    if (toggle && links) {
      const setOpen = (open) => {
        links.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", t(open ? "nav.closeMenu" : "nav.openMenu"));
      };
      toggle.addEventListener("click", () => setOpen(!links.classList.contains("is-open")));
      links.addEventListener("click", (event) => {
        if (event.target.closest("a")) setOpen(false);
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") setOpen(false);
      });
      window.addEventListener("resize", () => {
        if (window.innerWidth > 920) setOpen(false);
      });
    }

    const header = document.querySelector(".site-header");
    if (header) {
      const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.addEventListener("click", () => setLang(btn.getAttribute("data-lang-btn")));
    });

    document.querySelectorAll("[data-discord]").forEach((el) => {
      if (CONFIG.discordInvite) el.setAttribute("href", CONFIG.discordInvite);
    });

    document.querySelectorAll("[data-year]").forEach((el) => {
      el.textContent = String(new Date().getFullYear());
    });
  }

  function wireReveal() {
    const items = Array.from(document.querySelectorAll("[data-reveal]"));
    if (!items.length) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    items.forEach((el) => observer.observe(el));
  }

  window.NEXUS = {
    config: CONFIG,
    t,
    get lang() { return lang; },
    setLang,
    injectIcons,
    formatDate(ts) {
      if (!ts) return t("common.notAvailable");
      const date = new Date(ts);
      if (Number.isNaN(date.getTime())) return t("common.notAvailable");
      return new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en-GB", {
        day: "numeric", month: "short", year: "numeric"
      }).format(date);
    },
    formatBytes(bytes) {
      if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) return t("common.notAvailable");
      const units = ["B", "KB", "MB", "GB"];
      let value = bytes;
      let index = 0;
      while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
      const digits = value >= 10 || index === 0 ? 0 : 1;
      return value.toFixed(digits) + " " + units[index];
    }
  };

  applyDirection();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      injectIcons();
      wireNav();
      applyTranslations();
      wireReveal();
      if (params.get("lang") && SUPPORTED.includes(params.get("lang"))) setLang(params.get("lang"), true);
    });
  } else {
    injectIcons();
    wireNav();
    applyTranslations();
    wireReveal();
  }
})();
