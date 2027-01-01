<div align="center">
  <img src="public/icon.svg" alt="KuroShelf Logo" width="88" height="88" />
  <h1>KuroShelf</h1>
  <p><strong>One clean, local-first desktop library for every story and game you follow.</strong></p>
  <p>Track <strong>Manhwa · Manhua · Manga · Webcomics · Webnovels · Novels · Anime · Games</strong> — with live catalog lookup, animated cover showcases, personalized recommendations, and gaming-inspired themes.</p>

  <p>
    <a href="https://github.com/shonenkyo/kuroshelf/releases/latest">
      <img src="https://img.shields.io/github/v/release/shonenkyo/kuroshelf?style=for-the-badge&color=3b82f6&label=Latest%20Release" alt="Latest Release" />
    </a>
    <a href="https://github.com/shonenkyo/kuroshelf/releases/latest">
      <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11-1c222d?style=for-the-badge&logo=windows&logoColor=white" alt="Windows" />
    </a>
    <img src="https://img.shields.io/badge/Privacy-100%25%20Local--First-10b981?style=for-the-badge" alt="100% Local-First" />
    <img src="https://img.shields.io/badge/Stack-React%20%7C%20TypeScript%20%7C%20Electron-64748b?style=for-the-badge" alt="Tech Stack" />
  </p>

  <p>
    <a href="https://github.com/shonenkyo/kuroshelf/releases/latest"><strong>⬇ Download Windows App</strong></a>
    &nbsp;·&nbsp;
    <a href="#-screenshots">Screenshots</a>
    &nbsp;·&nbsp;
    <a href="#-features">Features</a>
    &nbsp;·&nbsp;
    <a href="#-run-locally">Run Locally</a>
    &nbsp;·&nbsp;
    <a href="#-publishing-releases">Releases</a>
  </p>
</div>

<br />

<p align="center">
  <img src="docs/screenshots/games-search.png" alt="KuroShelf — Live Search and Animated Featured Showcase" width="100%" />
</p>

---

## ✨ Features

| Feature | What You Get |
| --- | --- |
| **8 Media Types, Auto-Organized** | Tracks **Manhwa, Manhua, Manga, Webcomics, Webnovels, Novels, Anime, and Games**. Category folders and cover thumbnails appear automatically as soon as you add a title. |
| **Animated Right-Sliding Showcase** | Live **Featured** deck and **Browse by Category** cards cycle smoothly through randomized real covers from each category — click **Search Title** on any card to search that exact title, or hit **Shuffle Covers** / **Randomize**. |
| **Live Metadata Search & URL Scrape** | Search **AniList, Steam, CheapShark, MangaDex, Wuxiaworld, RanobeDB, MyAnimeList (Jikan), Open Library, and Wikipedia**, or paste a page URL to auto-fill title, cover art, creator, release year, totals, and synopsis. |
| **Smart Category Recommendations** | Discover similar titles tailored to what you already read, watch, or play — labeled clearly by media type inside **For You** and inside each category section. |
| **Where to Read, Watch & Play** | Direct links to official reading, streaming, and store platforms right inside each title's details, plus a collapsible **Webnovel Directories** panel. |
| **Gaming Themes & Custom Maker** | 14 built-in presets including **Obsidian, Daylight, Nord Frost, Steam Graphite, Xbox Emerald, PlayStation Pulse, and Switch Coral** — plus a live custom palette editor with JSON import/export. |
| **100% Local & No Login Required** | Zero accounts or cloud lock-in. Your library stays fast and private on your device with one-click **JSON / CSV export & import** anytime. |
| **Standalone Windows App + Auto-Updates** | Bundled Electron desktop app with its own local server (no Node.js required). Automatically checks GitHub Releases and installs updates in-app. |

---

## 📸 Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/search-showcase.png" alt="Search Showcase and Category Cover Cards" />
      <br />
      <sub><strong>Search &amp; Category Discovery</strong> — Live right-sliding showcase &amp; 8 randomized category cards</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/library-shelves.png" alt="My Library Category Shelves View" />
      <br />
      <sub><strong>Library Shelves</strong> — Auto-created shelves, progress steppers, ratings &amp; sidebar covers</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/category-anime.png" alt="Dedicated Anime Category Banner" />
      <br />
      <sub><strong>Category Banner</strong> — Atmospheric cover backdrop, sliding deck, stats &amp; recommendations</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/themes-modal.png" alt="Gaming Themes and Custom Theme Maker" />
      <br />
      <sub><strong>Themes &amp; Custom Maker</strong> — 14 classic &amp; gaming presets plus your own custom palettes</sub>
    </td>
  </tr>
</table>

---

## 📥 Download & Install (Windows)

### Option 1: Windows Installer *(Recommended)*
1. Go to the [**Latest Release**](https://github.com/shonenkyo/kuroshelf/releases/latest) page.
2. Download one of the Windows builds:
   - **`KuroShelf-Setup-1.1.0.exe`** — Standard installer *(Start Menu & Desktop shortcuts, uninstaller, **automatic updates**)*.
   - **`KuroShelf-Portable-1.1.0.exe`** — Portable app *(run directly, no installation needed)*.
3. Double-click the `.exe` to launch **KuroShelf**.

Once installed, KuroShelf checks GitHub Releases on startup and every 4 hours (or via **Check for updates** in the sidebar / **Help → Check for Updates…**). When an update is ready, click **Restart & Install**.

> **Windows SmartScreen note:** Unsigned community GitHub releases may show *"Windows protected your PC"*. If you downloaded the file from this repository's official **Releases** page, click **More info → Run anyway**.

### Option 2: Install from Source ZIP
1. Install **Node.js 20+**.
2. Click **Code → Download ZIP** and extract the folder.
3. Double-click **`windows\install-from-source.bat`** to install dependencies, build, and create Desktop & Start Menu shortcuts.

---

## 🔌 Supported Metadata Sources

| Category | Providers |
| --- | --- |
| **Anime** | AniList · MyAnimeList (Jikan) · Wikipedia |
| **Manhwa / Manhua / Manga** | AniList · MangaDex · MyAnimeList (Jikan) |
| **Webcomics** | MangaDex · AniList · Wikipedia |
| **Webnovels & Novels** | Wuxiaworld · RanobeDB · AniList · Open Library · Wikipedia |
| **Games** | Steam · CheapShark (Metacritic ratings) · Wikipedia |

> Offline? KuroShelf still launches instantly with **16 bundled curated cover artworks** (2 per media type) so every category looks crisp without an internet connection.

---

## 💻 Run Locally

```bash
git clone https://github.com/shonenkyo/kuroshelf.git
cd kuroshelf
npm install
npm run dev
```

Open **`http://localhost:3000`** in your browser.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Express + Vite dev server with live metadata lookup |
| `npm run build` | Build frontend (`dist/`) and bundled server (`dist/server.mjs`) |
| `npm run lint` | Run TypeScript type checks (`tsc --noEmit`) |
| `npm start` | Run the production server |

### Optional Environment Variables
See [`.env.example`](.env.example):
- `VITE_GITHUB_REPO_URL` — Links the in-app **Windows App (GitHub)** button directly to your repository's **Releases** page.

---

## 🚀 Publishing Releases

The automated GitHub Actions workflow ([`.github/workflows/windows-release.yml`](.github/workflows/windows-release.yml)) builds both Windows `.exe` files on `windows-latest` and publishes them to **GitHub Releases**.

```bash
git tag v1.2.0
git push origin v1.2.0
```

You can also trigger **Build Windows Installer** manually from the **Actions** tab.

---

## 🗂 Project Structure

```text
├── .github/workflows/windows-release.yml   # Automated Windows .exe build & Release workflow
├── desktop/                                # Electron wrapper & NSIS/portable packaging
├── docs/screenshots/                       # App preview images for GitHub
├── src/
│   ├── assets/images/                      # 16 bundled 3:4 fallback category covers
│   ├── components/                         # Library, Search, SlidingShowcase, Themes, Stats
│   ├── lib/                                # Local storage, showcase pool, themes & validation
│   └── types/                              # Shared TypeScript interfaces
├── windows/                                # Source-ZIP batch installers & setup guide
└── server.ts                               # Express metadata, showcase & recommendation proxy
```

---

<div align="center">
  <sub>Built with React 19, TypeScript, Tailwind CSS v4, Vite, Express &amp; Electron.</sub>
</div>
