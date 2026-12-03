# Project 2: Resume/Portfolio Website with Contact Me & Response Retrieval

## Features Implemented
- **Semantic Container Structure**: Uses `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, and `<footer>` with links to every section (`#home`, `#about`, `#skills`, `#experience`, `#projects`, `#contact`, `#admin`).
- **Contact Me Form with Dual Storage**:
  - Stores and retrieves responses in **Chrome `localStorage` in JSON format** (`portfolio_contact_responses_json`) with timestamps.
  - Supports **Google Sheets via Google Apps Script** (`apps-script/Code.gs`) configured solely in `config.js` (`APPS_SCRIPT_URL`).
- **Protected Admin Login Show/Hide Scenario**:
  - Zero hardcoded passwords in client code.
  - In Google Sheets mode, `Code.gs` validates credentials against **Apps Script Script Properties** (`ADMIN_USERNAME` / `ADMIN_PASSWORD`) and issues a short-lived `CacheService` session token required for `list` and `delete`.
  - In Local Preview mode (`APPS_SCRIPT_URL === ""`), you initialize a browser passcode (SHA-256 hashed in `localStorage`).
- **Light / Dark Theme Toggle**: CSS variables persisted via `localStorage`.
- **GitHub Pages Ready**: Pre-initialized Git repository on `main` with `.github/workflows/deploy.yml`.

## Google Sheets Setup (`apps-script/Code.gs`)
1. Open [Google Sheets](https://sheets.google.com) → **Extensions → Apps Script** and paste `apps-script/Code.gs`.
2. In **Project Settings → Script Properties**, add `ADMIN_USERNAME` and `ADMIN_PASSWORD` (or run `setupAdminCredentials("user", "password")` once).
3. Deploy as a **Web app** (`Execute as: Me`, `Who has access: Anyone`) and paste the `/exec` URL into `APPS_SCRIPT_URL` in `config.js`.

## Deploying to GitHub Pages
```bash
gh auth login
gh repo create portfolio-contact-app --public --source=. --remote=origin --push
```
Then in your GitHub repository **Settings → Pages**, choose **GitHub Actions** (or **Deploy from a branch → `main` / `(root)`**).
