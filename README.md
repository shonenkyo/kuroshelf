# KuroShelf

**KuroShelf** is a personal desktop media library for tracking **Manhwa, Manhua, Manga, Webcomics, Webnovels, Novels, Anime, and Games** in one clean workspace—with live web metadata lookup, type-based recommendations, reading/watching links, and gaming-inspired custom themes.

---

## Features

- **8 Media Types with Auto-Created Categories** — Tracks Manhwa, Manhua, Manga, Webcomics, Webnovels, Novels, Anime, and Games. Category folders appear automatically as soon as you add a title of that type.
- **Live Metadata Lookup & URL Import** — Search AniList, MyAnimeList (Jikan), MangaDex, Wikipedia, Wuxiaworld, RanobeDB, Open Library, and Steam, or paste a page URL to auto-fill title, cover art, creator, release year, progress totals, and synopsis.
- **Where to Read, Watch & Play** — Displays official reading, streaming, and store links directly inside each title's details, plus a collapsible **Webnovel Directories** panel.
- **Category-Wise Recommendations** — Suggests similar titles based on what you already read, watch, or play, clearly labeled by media type (`Manhwa`, `Webnovel`, `Anime`, `Game`, etc.).
- **Gaming Themes & Custom Theme Maker** — Switch between preset gaming color themes or design, preview, export, and import your own custom palette.
- **Free Local Mode & Optional Cloud Sync** — Use KuroShelf immediately with **no sign-in required** (saved locally on your device), or optionally sign in with Google to sync privately via Firebase Firestore. Export your library to JSON or CSV anytime.
- **Standalone Windows Desktop App with Auto-Updates** — Runs in its own native Windows window using a bundled local server (no separate Node.js needed). Installer builds automatically check GitHub Releases, download new versions in the background, and let you restart to install right from the app page.

---

## Download & Install on Windows

### Option 1: Windows Installer (Recommended)
1. Open this repository's **Releases** page on GitHub.
2. Under the latest release, download one of the `.exe` files:
   - **`KuroShelf-Setup-1.0.0.exe`** — Standard installer (adds **Start Menu** & **Desktop** shortcuts, an uninstaller, and **automatic updates**).
   - **`KuroShelf-Portable-1.0.0.exe`** — Portable version (run directly without installing).
3. Double-click the downloaded file to launch **KuroShelf**.

Once installed, KuroShelf automatically checks for new releases on startup and every 4 hours (or click **Check for updates** in the sidebar / **Help → Check for Updates…**). When a new release is ready, click **Restart & Install** inside the app page.

> **Windows SmartScreen note:** Unsigned community GitHub releases may trigger a *"Windows protected your PC"* warning. If you downloaded the file from this repository's official **Releases** page, click **More info → Run anyway**.

### Option 2: Install from Source ZIP
If you prefer downloading the source code directly:
1. Install **Node.js 20+**.
2. On GitHub, click **Code → Download ZIP** and extract the folder.
3. Double-click **`windows\install-from-source.bat`**.
4. The script installs dependencies, builds KuroShelf, and creates **Desktop** and **Start Menu** shortcuts.

---

## Publishing Windows Releases (For Repository Owners)

This repository includes an automated GitHub Actions workflow (`.github/workflows/windows-release.yml`) that builds both Windows `.exe` files on a `windows-latest` runner and uploads them to **GitHub Releases**.

To publish a release:
1. Go to the **Actions** tab on GitHub.
2. Select **Build Windows Installer**.
3. Click **Run workflow** (or push a version tag such as `v1.0.0`):
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
4. Once the workflow finishes, `KuroShelf-Setup-*.exe` and `KuroShelf-Portable-*.exe` will appear under **Releases**.

---

## Running Locally for Development

```bash
npm install
npm run dev
```

The app runs locally at `http://localhost:3000`.

### Optional Environment Variables
See `.env.example`:
- `VITE_GITHUB_REPO_URL` — Set to your GitHub repo URL (e.g. `https://github.com/your-username/kuroshelf`) so the in-app **Windows App (GitHub)** button links directly to your **Releases** page.

---

## Project Structure

```text
├── .github/workflows/windows-release.yml   # Automated Windows .exe build & Release workflow
├── desktop/                                # Electron wrapper & NSIS/portable build config
│   ├── main.cjs
│   ├── preload.cjs
│   └── package.json
├── windows/                                # Source ZIP installer scripts & extra Windows notes
│   ├── install-from-source.bat
│   ├── start-kuroshelf.bat
│   └── README.md
├── src/                                    # React + TypeScript + Tailwind frontend
├── server.ts                               # Express API proxy for metadata, links & recommendations
└── firebase-applet-config.json             # Firebase client configuration
```
