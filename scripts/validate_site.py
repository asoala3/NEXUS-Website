#!/usr/bin/env python3
"""Static validation for the NEXUS website before GitHub Pages deployment.

Runs on the local machine and in the Pages workflow. No third-party packages.
"""
from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
SITE_BASE = "https://asoala3.github.io/NEXUS-Website"
OFFICIAL_DISCORD = "https://discord.com/invite/dYY4nZfuMd"
PAGES = [
    "index.html",
    "features.html",
    "downloads.html",
    "premium.html",
    "docs.html",
    "support.html",
    "404.html",
]
SITEMAP_PAGES = [page for page in PAGES if page != "404.html"]
REQUIRED_FILES = [
    *PAGES,
    "favicon.ico",
    "robots.txt",
    "sitemap.xml",
    ".github/workflows/deploy.yml",
    "assets/css/site.css",
    "assets/js/config.js",
    "assets/js/i18n.js",
    "assets/js/site.js",
    "assets/js/releases.js",
]
ARCHIVE_SUFFIXES = {".exe", ".msi", ".zip", ".7z", ".msix", ".appx"}
SECRET_PATTERNS = [
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
]
PLACEHOLDER_PATTERNS = [
    re.compile(r"GITHUB-USERNAME"),
    re.compile(r"your-username", re.IGNORECASE),
    re.compile(r"example\.com", re.IGNORECASE),
    re.compile(r"lorem ipsum", re.IGNORECASE),
    re.compile(r"\bTODO\b"),
    re.compile(r"\bFIXME\b"),
]

errors: list[str] = []
warnings: list[str] = []


def fail(message: str) -> None:
    errors.append(message)


def warn(message: str) -> None:
    warnings.append(message)


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: dict[str, int] = {}
        self.links: list[tuple[str, str]] = []
        self.i18n_keys: list[str] = []
        self.i18n_attr_specs: list[str] = []
        self.metas: list[dict[str, str]] = []
        self.h1 = 0
        self.title = ""
        self._in_title = False
        self.has_charset = False
        self.has_viewport = False
        self.data_discord_hrefs: list[str] = []
        self.imgs_without_alt: list[str] = []
        self.html_attrs: dict[str, str] = {}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        data = {key: (value if value is not None else "") for key, value in attrs}

        if tag == "html":
            self.html_attrs = data
        if tag == "meta":
            self.metas.append(data)
            if "charset" in data:
                self.has_charset = True
            if data.get("name") == "viewport":
                self.has_viewport = True
        if "id" in data:
            self.ids[data["id"]] = self.ids.get(data["id"], 0) + 1
        if tag == "h1":
            self.h1 += 1
        if tag == "title":
            self._in_title = True
        if tag == "img":
            if "alt" not in data:
                self.imgs_without_alt.append(data.get("src", "?"))
        if tag in {"a", "link", "script", "img", "source"}:
            for attr in ("href", "src"):
                value = data.get(attr)
                if value:
                    self.links.append((f"{tag}[{attr}]", value))
                    if "discord.com" in value:
                        self.data_discord_hrefs.append(value)
        if data.get("data-discord") is not None and data.get("href"):
            self.data_discord_hrefs.append(data["href"])
        if "data-i18n" in data:
            self.i18n_keys.append(data["data-i18n"])
        if "data-i18n-attr" in data:
            self.i18n_attr_specs.append(data["data-i18n-attr"])

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title += data


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def parse_dictionary(source: str, name: str) -> set[str]:
    match = re.search(r"const " + name + r" = \{(.*?)\n  \};", source, re.S)
    if not match:
        fail(f"i18n.js: could not locate the {name} dictionary")
        return set()
    return set(re.findall(r'"([A-Za-z0-9_.]+)":', match.group(1)))


def local_target(value: str) -> str | None:
    if not value or value.startswith("#"):
        return None
    parsed = urlparse(value)
    if parsed.scheme or value.startswith("//"):
        return None
    if parsed.path.startswith("/"):
        return None
    return parsed.path or None


def main() -> int:
    if not ROOT.is_dir():
        print(f"FAIL: site root not found at {ROOT}")
        return 1

    for relative in REQUIRED_FILES:
        if not (ROOT / relative).is_file():
            fail(f"missing required file: {relative}")

    for path in ROOT.rglob("*"):
        if path.is_file() and path.suffix.lower() in ARCHIVE_SUFFIXES:
            fail(f"installer/archive must not be committed to the site repo: {path.relative_to(ROOT)}")

    i18n_source = read(ROOT / "assets/js/i18n.js") if (ROOT / "assets/js/i18n.js").is_file() else ""
    en_keys = parse_dictionary(i18n_source, "en")
    ar_keys = parse_dictionary(i18n_source, "ar")
    if en_keys:
        for key in sorted(en_keys - ar_keys):
            fail(f"i18n: Arabic translation missing for key: {key}")
        for key in sorted(ar_keys - en_keys):
            fail(f"i18n: English translation missing for key: {key}")
        if len(en_keys) < 150:
            fail(f"i18n: English dictionary looks incomplete ({len(en_keys)} keys)")
        for required_key in ("common.skip", "common.downloadForWindows", "meta.home.title"):
            if required_key not in en_keys:
                fail(f"i18n: required key missing from English dictionary: {required_key}")

    config_source = read(ROOT / "assets/js/config.js") if (ROOT / "assets/js/config.js").is_file() else ""
    if OFFICIAL_DISCORD not in config_source:
        fail("config.js: official Discord invite is missing")
    if "asoala3/NEXUS-Website" not in config_source:
        fail("config.js: releasesRepo must point at the public website repository")
    if "SITE_BASE" in config_source or "http://" in config_source:
        fail("config.js: site URL must use HTTPS")

    pages_seen: list[str] = []
    page_of: dict[str, PageParser] = {}
    for relative in PAGES:
        path = ROOT / relative
        if not path.is_file():
            continue
        pages_seen.append(relative)
        parser = PageParser()
        parser.feed(read(path))
        parser.close()
        page_of[relative] = parser

        if not parser.title.strip():
            fail(f"{relative}: missing <title>")
        if not parser.has_charset:
            fail(f"{relative}: missing charset declaration")
        if not parser.has_viewport:
            fail(f"{relative}: missing viewport meta tag")
        if parser.h1 != 1:
            fail(f"{relative}: expected exactly one <h1>, found {parser.h1}")

        descriptions = [m for m in parser.metas if m.get("name") == "description" and m.get("content")]
        if not descriptions:
            fail(f"{relative}: missing meta description")

        og_images = [m for m in parser.metas if m.get("property") == "og:image"]
        if not og_images:
            fail(f"{relative}: missing Open Graph image")
        for meta in og_images:
            url = meta.get("content", "")
            if not url.startswith(SITE_BASE + "/"):
                fail(f"{relative}: og:image must be an absolute site URL")
            else:
                target = ROOT / url[len(SITE_BASE) + 1 :]
                if not target.is_file():
                    fail(f"{relative}: og:image file does not exist: {target.relative_to(ROOT)}")

        for element_id, count in parser.ids.items():
            if count > 1:
                fail(f"{relative}: duplicate id '{element_id}'")

        for source in parser.imgs_without_alt:
            fail(f"{relative}: image without alt text: {source}")

        for label, value in parser.links:
            if value.startswith("http://"):
                fail(f"{relative}: insecure external link in {label}: {value}")
            target = local_target(value)
            if target is None:
                continue
            resolved = ROOT / target
            if not resolved.is_file():
                fail(f"{relative}: broken local link in {label}: {value}")

        for href in parser.data_discord_hrefs:
            if href != OFFICIAL_DISCORD:
                fail(f"{relative}: Discord link must be {OFFICIAL_DISCORD} (found {href})")

        for key in parser.i18n_keys:
            if key not in en_keys:
                fail(f"{relative}: data-i18n key not defined in English: {key}")
            if key not in ar_keys:
                fail(f"{relative}: data-i18n key not defined in Arabic: {key}")
        for spec in parser.i18n_attr_specs:
            for pair in spec.split(";"):
                if ":" not in pair:
                    fail(f"{relative}: malformed data-i18n-attr value: {spec}")
                    continue
                _, key = (part.strip() for part in pair.split(":", 1))
                if key not in en_keys:
                    fail(f"{relative}: data-i18n-attr key not defined in English: {key}")
                if key not in ar_keys:
                    fail(f"{relative}: data-i18n-attr key not defined in Arabic: {key}")

    for required_page in PAGES:
        if required_page not in pages_seen:
            fail(f"page was not parsed: {required_page}")

    downloads = page_of.get("downloads.html")
    if downloads is not None:
        sources = [value for label, value in downloads.links if label.startswith("script")]
        if not any(value.endswith("releases.js") for value in sources):
            fail("downloads.html: releases.js is not loaded")
        if "latest-release" not in downloads.ids:
            fail("downloads.html: release container #latest-release is missing")

    sitemap_path = ROOT / "sitemap.xml"
    if sitemap_path.is_file():
        sitemap = read(sitemap_path)
        for page in SITEMAP_PAGES:
            expected = f"{SITE_BASE}/" if page == "index.html" else f"{SITE_BASE}/{page}"
            if expected not in sitemap:
                fail(f"sitemap.xml: missing entry for {page}")
        if "404.html" in sitemap:
            fail("sitemap.xml: 404 page must not be listed")

    robots_path = ROOT / "robots.txt"
    if robots_path.is_file():
        robots = read(robots_path)
        if f"{SITE_BASE}/sitemap.xml" not in robots:
            fail("robots.txt: sitemap location is missing or wrong")
        if "Disallow: /" in robots:
            fail("robots.txt: the whole site is disallowed")

    workflow_path = ROOT / ".github/workflows/deploy.yml"
    if workflow_path.is_file():
        workflow = read(workflow_path)
        for marker in ("actions/deploy-pages", "actions/upload-pages-artifact", "branches: [main]", "validate_site.py"):
            if marker not in workflow:
                fail(f"deploy workflow: missing '{marker}'")

    releases_path = ROOT / "assets/js/releases.js"
    if releases_path.is_file():
        releases = read(releases_path)
        for marker in ("trustedURL", "prerelease", "draft", "sessionStorage"):
            if marker not in releases:
                fail(f"releases.js: expected release-handling code for '{marker}'")
        if "parsed.hostname !== \"github.com\"" not in releases:
            fail("releases.js: download URLs must be restricted to github.com")

    text_files = [
        path for path in ROOT.rglob("*")
        if path.is_file() and path.suffix.lower() in {".html", ".css", ".js", ".md", ".txt", ".xml", ".yml", ".py"}
    ]
    for path in text_files:
        try:
            content = read(path)
        except UnicodeDecodeError:
            warn(f"skipped non-UTF-8 file: {path.relative_to(ROOT)}")
            continue
        for pattern in SECRET_PATTERNS:
            if pattern.search(content):
                fail(f"possible secret material in {path.relative_to(ROOT)}")
        if path.suffix.lower() in {".html", ".md"}:
            for pattern in PLACEHOLDER_PATTERNS:
                if pattern.search(content):
                    fail(f"placeholder text in {path.relative_to(ROOT)}: {pattern.pattern}")

    for message in warnings:
        print(f"WARN  {message}")
    for message in errors:
        print(f"FAIL  {message}")

    if errors:
        print(f"\n{len(errors)} problem(s) found.")
        return 1

    print(f"OK    {len(pages_seen)} pages, {len(en_keys)} English keys, {len(ar_keys)} Arabic keys validated.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
