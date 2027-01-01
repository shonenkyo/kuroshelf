# KuroShelf for Windows (GitHub Distribution)

KuroShelf is distributed as a **Windows desktop app through GitHub Releases** instead of installing from the browser site.

## Option 1: Download the Windows Installer (Recommended)
1. Open the repository's **Releases** page on GitHub.
2. Under the latest release, download:
   - **`KuroShelf-Setup-<version>.exe`** — Standard Windows installer (adds Start Menu & Desktop shortcuts, includes uninstaller).
   - **`KuroShelf-Portable-<version>.exe`** — Single-file portable app (no installation required).
3. Run the `.exe` file to launch **KuroShelf**.

> **SmartScreen note:** Because community GitHub builds are unsigned by default, Windows SmartScreen may show *"Windows protected your PC"*. Click **More info → Run anyway** if you downloaded it from the official repository release.

## Publishing a Windows Release on GitHub (For Repo Owner)
The included GitHub Actions workflow (`.github/workflows/windows-release.yml`) automatically builds both Windows `.exe` files on a `windows-latest` runner and publishes them to **GitHub Releases**.

To publish a release:
1. Push this project to GitHub.
2. **Either** push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   **Or** open the **Actions** tab on GitHub → **Build Windows Installer** → **Run workflow**.
3. Wait a few minutes for the workflow to finish. Both `KuroShelf-Setup-*.exe` and `KuroShelf-Portable-*.exe` will appear under **Releases**.

## Option 2: Install Directly from GitHub Source ZIP
If you prefer cloning or downloading the source ZIP instead of using a prebuilt `.exe`:
1. Make sure **Node.js 20+** is installed.
2. Double-click `windows\install-from-source.bat`.
3. It installs dependencies, builds the app, and creates **KuroShelf** shortcuts on your Desktop and Start Menu.

## Optional: Linking the App's Download Button to Your Repo
Set `VITE_GITHUB_REPO_URL` in your `.env` (for example `https://github.com/your-username/kuroshelf`) so the **Download for Windows** button opens your GitHub Releases page directly.
