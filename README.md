# NEXUS Game Booster — Official Website

Static website for **NEXUS Game Booster**. Plain HTML, CSS and JavaScript: no
build step, no Node dependency, no server-side code. It is published with GitHub
Pages and reads the Windows builds from GitHub Releases at runtime.

- Site: `https://asoala3.github.io/NEXUS-Website/`
- Releases: `https://github.com/asoala3/NEXUS-Website/releases`
- Discord: `https://discord.com/invite/dYY4nZfuMd`

The desktop application and the licensing service live in their own
repositories. This repository contains the website only — never installers,
signing keys, license data or backend secrets.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home: hero, screenshots, capabilities, free vs Premium, FAQ |
| `features.html` | Every real feature, plus what NEXUS deliberately does not do |
| `downloads.html` | Live release data from the GitHub Releases API |
| `premium.html` | Premium benefits, activation flow, comparison, FAQ |
| `docs.html` | Install, first launch, boost, automation, licensing, troubleshooting |
| `support.html` | Discord support, bug-reporting steps, common problems |
| `404.html` | Custom not-found page |
| `robots.txt`, `sitemap.xml` | Crawler metadata |
| `.github/workflows/deploy.yml` | Validation + Pages deployment |

Shared assets: `assets/css/site.css`, `assets/js/config.js`,
`assets/js/i18n.js`, `assets/js/site.js`, `assets/js/releases.js`.

## Configuration

Edit `assets/js/config.js` when the repository, account or invite changes:

```js
window.NEXUS_CONFIG = Object.freeze({
  releasesRepo: "asoala3/NEXUS-Website",
  discordInvite: "https://discord.com/invite/dYY4nZfuMd",
  siteUrl: "https://asoala3.github.io/NEXUS-Website",
  releasesPage: "https://github.com/asoala3/NEXUS-Website/releases"
});
```

If the account or repository changes, also update the absolute URLs in each
page's canonical/Open Graph tags, `sitemap.xml`, `robots.txt`, and the
`<base href="/NEXUS-Website/">` in `404.html`.

## Local preview

```powershell
cd NEXUS-Website
python -m http.server 8080
```

Open `http://localhost:8080/`. Release data still comes from the live GitHub
API; until a public release exists the Downloads page shows the Coming Soon
state, which is the correct behaviour.

## Validation

```powershell
python scripts/validate_site.py
```

The script checks required files, per-page metadata, broken local links, image
`alt` text, duplicate IDs, English/Arabic key parity, Discord URLs, sitemap and
robots entries, workflow wiring, allowed download hosts, and accidental
installer or secret files. The Pages workflow runs the same command before
uploading the artifact, so a failing check blocks deployment.

## Deployment

### 1. Create the repository

On GitHub: **New repository** → name `NEXUS-Website` → **Public** → do not add a
README, `.gitignore` or license. Keep the default branch `main`.

### 2. Upload the website

Command line:

```powershell
cd NEXUS-Website
git init
git add .
git commit -m "Initial NEXUS website"
git remote add origin https://github.com/asoala3/NEXUS-Website.git
git branch -M main
git push -u origin main
```

Or use **Add file → Upload files** in the empty repository and drag the
contents of the `NEXUS-Website` folder (not the folder itself).

### 3. Configure GitHub Pages

Repository → **Settings → Pages → Build and deployment**:

- **Source:** `GitHub Actions`

No branch selection and no Jekyll configuration are needed.

### 4. Enable Actions

Open the **Actions** tab once and approve workflow runs if GitHub asks. The
workflow `Deploy NEXUS Website` runs on every push to `main` and can also be
started manually with **Run workflow**. It validates the site, stages
`_site/`, uploads the Pages artifact and deploys it.

### 5. Public URL

`https://asoala3.github.io/NEXUS-Website/`

The first deployment usually finishes within one to three minutes. The URL is
also printed in the deployment job summary.

### 6. Verify

- Every page loads over HTTPS and refresh works.
- The language switch flips English LTR and Arabic RTL and survives a reload.
- Navigation, footer links, sitemap and `robots.txt` resolve under the
  `/NEXUS-Website/` base path.
- The browser console is free of errors and no asset returns 404.
- The Downloads page shows **No public release yet** until step 7 is done —
  that is expected, not a failure.

### 7. Publish the first Windows build

1. Open **Releases → Draft a new release**.
2. Tag: `v1.0.0`; target: `main`; title: `NEXUS Game Booster 1.0.0`.
3. Attach the built package from your machine, for example
   `dist/NexusGameBooster-1.0.0-win64.zip`. Never commit it to this repository.
4. Paste the notes from `release-notes/v1.0.0.md`, including the SHA-256.
5. Leave **Set as a pre-release** and **Set as the latest release** in their
   default stable positions, then publish.

GitHub serves release assets from its own storage; the website never proxies
or copies the installer.

### 8. How discovery works

`assets/js/releases.js` requests
`https://api.github.com/repos/asoala3/NEXUS-Website/releases?per_page=20`:

1. Draft and pre-release entries are discarded.
2. The newest stable release becomes the primary download.
3. Windows assets are ranked so the Setup EXE (`*Setup*.exe`) is preferred,
   then `.msi`, then any other `.exe`, then `.zip`. The selected URL must be
   `https://github.com/asoala3/NEXUS-Website/releases/download/...`.
4. Version, date, size, notes and the SHA-256 digest (when GitHub exposes one,
   otherwise a 64-character checksum written in the release notes) are rendered.
5. Older stable releases fill the history and changelog sections.
6. Responses are cached in `sessionStorage` for ten minutes; `404` shows the
   Coming Soon state; rate limiting or network failure shows a retry state and
   never a fake download button.

Unleash a new build by publishing another stable release with a higher tag and
the Windows package attached. No website change or redeploy is required.

## Notes

- GitHub's public API allows 60 unauthenticated requests per hour per IP. The
  ten-minute session cache keeps normal browsing well under that.
- The site has no checkout, never asks for a license key, and writes nothing
  license-related to browser storage.
- SmartScreen may warn when running the current package because the build is
  not code-signed. The checksum and release notes are the verification path.
