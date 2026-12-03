# Project 2: Resume/Portfolio Website with Contact Me & Response Retrieval

## Features Implemented
- **Semantic Container Structure**: Uses `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, and `<footer>` with links to every section (`#home`, `#about`, `#skills`, `#experience`, `#projects`, `#contact`, `#admin`).
- **Contact Me Form with Dual Storage**:
  - Stores and retrieves responses in **Chrome `localStorage` in JSON format** (`portfolio_contact_responses_json`) with timestamps.
  - Supports seamless upgrade to **Google Sheets via Google Apps Script** (`apps-script/Code.gs`) using `APPS_SCRIPT_URL` in `config.js` or via the **Apps Script URL** modal in the Admin view.
- **Admin Login Show/Hide Scenario**: Toggles CSS `.is-hidden` class via JavaScript to replace the login form with the User Responses inbox (`admin` / `admin123`).
- **Light / Dark Theme Toggle**: CSS variables persisted via `localStorage`.
- **GitHub Pages Ready**: Includes `.github/workflows/deploy.yml` for one-click GitHub Pages deployment.

## Deploying to GitHub Pages
This directory is pre-initialized as a Git repository with branch `main`. To publish publicly:
```bash
gh auth login
gh repo create portfolio-contact-app --public --source=. --remote=origin --push
```
Then in your GitHub repository **Settings → Pages**, set **Source** to **GitHub Actions** (or **Deploy from a branch → `main` / `(root)`**). Your site will be live at `https://<your-username>.github.io/portfolio-contact-app/`.
