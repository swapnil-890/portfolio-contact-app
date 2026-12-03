(() => {
  "use strict";

  const CFG = window.PORTFOLIO_CONFIG;
  const KEYS = CFG.STORAGE_KEYS;

  const state = {
    responses: loadResponsesFromLocalStorage(),
    adminToken: sessionStorage.getItem(KEYS.ADMIN_TOKEN) || "",
    get isAdmin() {
      return Boolean(this.adminToken);
    },
    appsScriptUrl: (CFG.APPS_SCRIPT_URL || "").trim()
  };

  const dom = {
    navToggle: document.getElementById("navToggle"),
    navMenu: document.getElementById("navMenu"),
    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    themeText: document.getElementById("themeText"),

    activeDbLabel: document.getElementById("activeDbLabel"),
    contactForm: document.getElementById("contactForm"),
    contactName: document.getElementById("contactName"),
    contactEmail: document.getElementById("contactEmail"),
    contactSubject: document.getElementById("contactSubject"),
    contactMessage: document.getElementById("contactMessage"),
    sendContactBtn: document.getElementById("sendContactBtn"),
    contactFeedback: document.getElementById("contactFeedback"),

    adminLoginSection: document.getElementById("adminLoginSection"),
    userResponsesSection: document.getElementById("userResponsesSection"),
    adminLoginForm: document.getElementById("adminLoginForm"),
    adminUser: document.getElementById("adminUser"),
    adminPass: document.getElementById("adminPass"),
    togglePassBtn: document.getElementById("togglePassBtn"),
    loginErrorMsg: document.getElementById("loginErrorMsg"),
    adminLoginBtn: document.getElementById("adminLoginBtn"),
    loginModeNote: document.getElementById("loginModeNote"),
    adminLogoutBtn: document.getElementById("adminLogoutBtn"),

    responseCount: document.getElementById("responseCount"),
    responsesSourceNote: document.getElementById("responsesSourceNote"),
    responsesList: document.getElementById("responsesList"),
    syncSheetsBtn: document.getElementById("syncSheetsBtn"),
    viewJsonBtn: document.getElementById("viewJsonBtn"),

    jsonModal: document.getElementById("jsonModal"),
    jsonPreview: document.getElementById("jsonPreview"),
    closeJsonModal: document.getElementById("closeJsonModal"),
    yearNow: document.getElementById("yearNow")
  };

  function init() {
    dom.yearNow.textContent = new Date().getFullYear();
    initTheme();
    initNavigation();
    updateDbIndicators();
    updateAdminVisibility();
    bindListeners();

    if (state.appsScriptUrl && state.isAdmin) {
      fetchResponsesFromSheets();
    }
  }

  // =========================================================================
  // Light / Dark Theme Persistence
  // =========================================================================
  function initTheme() {
    const saved = localStorage.getItem(KEYS.THEME);
    const defaultDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (defaultDark ? "dark" : "light"));
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(KEYS.THEME, theme);
    const isDark = theme === "dark";
    dom.themeIcon.textContent = isDark ? "☀️" : "🌙";
    dom.themeText.textContent = isDark ? "Light Mode" : "Dark Mode";
  }

  // =========================================================================
  // Responsive Navigation
  // =========================================================================
  function initNavigation() {
    dom.navToggle.addEventListener("click", () => {
      const open = dom.navMenu.classList.toggle("open");
      dom.navToggle.setAttribute("aria-expanded", String(open));
    });

    dom.navMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        dom.navMenu.classList.remove("open");
        dom.navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // =========================================================================
  // localStorage JSON Storage + Google Apps Script Database
  // =========================================================================
  function loadResponsesFromLocalStorage() {
    try {
      const rawJson = localStorage.getItem(KEYS.RESPONSES_JSON);
      const parsed = rawJson ? JSON.parse(rawJson) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveResponsesToLocalStorage() {
    localStorage.setItem(KEYS.RESPONSES_JSON, JSON.stringify(state.responses));
  }

  async function postToAppsScript(payload) {
    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.status === "error") {
      if (data.code === "UNAUTHORIZED") {
        expireSession();
      }
      throw new Error(data.message || "Apps Script error");
    }
    return data;
  }

  async function fetchResponsesFromSheets() {
    if (!state.appsScriptUrl || !state.adminToken) return;
    try {
      const sep = state.appsScriptUrl.includes("?") ? "&" : "?";
      const url = `${state.appsScriptUrl}${sep}action=list&token=${encodeURIComponent(state.adminToken)}&t=${Date.now()}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.status === "error") {
        if (data.code === "UNAUTHORIZED") {
          expireSession();
        }
        throw new Error(data.message || "Unauthorized");
      }
      if (data && Array.isArray(data.responses)) {
        const remoteIds = new Set(data.responses.map((r) => r.id));
        const pendingLocal = state.responses.filter((r) => !remoteIds.has(r.id) && r.source !== "Google Sheets");
        const remoteNormalized = data.responses.map((r) => ({ ...r, source: "Google Sheets" }));
        state.responses = [...pendingLocal, ...remoteNormalized];
        saveResponsesToLocalStorage();
        if (state.isAdmin) renderResponses();
      }
    } catch (err) {
      if (state.isAdmin) {
        dom.responsesSourceNote.textContent = `Could not sync Google Sheets (${err.message}). Showing local JSON cache.`;
      }
    }
  }

  // =========================================================================
  // Contact Me Form Submission (Optimistic Update)
  // =========================================================================
  function validateContactForm() {
    let ok = true;
    const checks = [
      [dom.contactName, "contactNameError", (v) => v.length >= 2, "Please enter your name."],
      [dom.contactEmail, "contactEmailError", (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "Enter a valid email address."],
      [dom.contactSubject, "contactSubjectError", (v) => v.length >= 2, "Please include a subject."],
      [dom.contactMessage, "contactMessageError", (v) => v.length >= 5, "Message must be at least 5 characters."]
    ];

    checks.forEach(([input, errId, testFn, msg]) => {
      const val = input.value.trim();
      const errEl = document.getElementById(errId);
      if (!testFn(val)) {
        errEl.textContent = msg;
        ok = false;
      } else {
        errEl.textContent = "";
      }
    });

    return ok;
  }

  async function handleContactSubmit(e) {
    e.preventDefault();
    if (!validateContactForm()) return;

    const now = new Date();
    const entry = {
      id: `MSG-${Date.now().toString(36).toUpperCase()}`,
      name: dom.contactName.value.trim(),
      email: dom.contactEmail.value.trim(),
      subject: dom.contactSubject.value.trim(),
      message: dom.contactMessage.value.trim(),
      timestamp: now.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      }),
      isoTimestamp: now.toISOString(),
      source: state.appsScriptUrl ? "Syncing..." : "localStorage JSON"
    };

    // Optimistic UI update + localStorage JSON save
    dom.sendContactBtn.disabled = true;
    state.responses.unshift(entry);
    saveResponsesToLocalStorage();
    if (state.isAdmin) renderResponses();

    dom.contactForm.reset();
    dom.contactFeedback.textContent = state.appsScriptUrl
      ? "Message captured! Syncing with Google Sheets..."
      : "Message saved to localStorage JSON with timestamp!";

    if (state.appsScriptUrl) {
      try {
        await postToAppsScript({ action: "submit", response: entry });
        entry.source = "Google Sheets";
        saveResponsesToLocalStorage();
        if (state.isAdmin) renderResponses();
        dom.contactFeedback.textContent = "Message sent and stored in Google Sheets!";
      } catch {
        entry.source = "localStorage JSON (Pending Sync)";
        saveResponsesToLocalStorage();
        if (state.isAdmin) renderResponses();
        dom.contactFeedback.textContent = "Saved locally in JSON (Google Sheets unreachable right now).";
      }
    }

    dom.sendContactBtn.disabled = false;
  }

  // =========================================================================
  // Admin Login Show/Hide Scenario (CSS .is-hidden + JS, No Hardcoded Passwords)
  // =========================================================================
  async function hashCredential(username, password) {
    const raw = `${username.trim().toLowerCase()}:${password}`;
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(raw);
      const digest = await window.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv-${(h >>> 0).toString(16)}`;
  }

  function expireSession() {
    state.adminToken = "";
    sessionStorage.removeItem(KEYS.ADMIN_TOKEN);
    updateAdminVisibility();
  }

  async function handleAdminLogin(e) {
    e.preventDefault();
    const u = dom.adminUser.value.trim();
    const p = dom.adminPass.value;

    if (u.length < 2 || p.length < 4) {
      dom.loginErrorMsg.textContent = "Enter a username (min 2 chars) and password (min 4 chars).";
      return;
    }

    dom.adminLoginBtn.disabled = true;
    dom.loginErrorMsg.textContent = "";

    try {
      if (state.appsScriptUrl) {
        const res = await postToAppsScript({ action: "login", username: u, password: p });
        state.adminToken = res.token;
        sessionStorage.setItem(KEYS.ADMIN_TOKEN, state.adminToken);
        dom.adminLoginForm.reset();
        updateAdminVisibility();
        await fetchResponsesFromSheets();
      } else {
        const digest = await hashCredential(u, p);
        const existingHash = localStorage.getItem(KEYS.LOCAL_AUTH);
        if (!existingHash) {
          localStorage.setItem(KEYS.LOCAL_AUTH, digest);
          state.adminToken = `local-${Date.now()}`;
          sessionStorage.setItem(KEYS.ADMIN_TOKEN, state.adminToken);
          dom.adminLoginForm.reset();
          updateAdminVisibility();
        } else if (digest === existingHash) {
          state.adminToken = `local-${Date.now()}`;
          sessionStorage.setItem(KEYS.ADMIN_TOKEN, state.adminToken);
          dom.adminLoginForm.reset();
          updateAdminVisibility();
        } else {
          dom.loginErrorMsg.textContent = "Invalid local admin credentials for this browser.";
        }
      }
    } catch (err) {
      dom.loginErrorMsg.textContent = err.message || "Authentication failed.";
    } finally {
      dom.adminLoginBtn.disabled = false;
    }
  }

  async function handleAdminLogout() {
    const token = state.adminToken;
    expireSession();
    if (state.appsScriptUrl && token) {
      try {
        await postToAppsScript({ action: "logout", token });
      } catch {
        // Best-effort token invalidation
      }
    }
  }

  function updateAdminVisibility() {
    if (state.isAdmin) {
      // Replace admin login section with user responses section
      dom.adminLoginSection.classList.add("is-hidden");
      dom.userResponsesSection.classList.remove("is-hidden");
      renderResponses();
    } else {
      dom.userResponsesSection.classList.add("is-hidden");
      dom.adminLoginSection.classList.remove("is-hidden");
      updateLoginModeNote();
    }
  }

  function updateLoginModeNote() {
    if (state.appsScriptUrl) {
      dom.loginModeNote.textContent = "Verified against Google Apps Script Script Properties.";
      dom.adminLoginBtn.textContent = "Log In";
    } else if (!localStorage.getItem(KEYS.LOCAL_AUTH)) {
      dom.loginModeNote.textContent =
        "Local Preview Mode: choose a username & passcode (min 4 chars) to initialize browser admin access.";
      dom.adminLoginBtn.textContent = "Set Local Passcode & Log In";
    } else {
      dom.loginModeNote.textContent =
        "Local Preview Mode: sign in with the admin passcode you configured for this browser.";
      dom.adminLoginBtn.textContent = "Log In";
    }
  }

  function renderResponses() {
    dom.responseCount.textContent = state.responses.length;
    dom.responsesSourceNote.textContent = state.appsScriptUrl
      ? "Synced with Google Sheets Apps Script + local JSON cache."
      : "Reading from Chrome localStorage (JSON format).";

    if (!state.responses.length) {
      dom.responsesList.innerHTML = `<div class="card response-card"><p class="muted">No user responses yet. Submit the Contact Me form above to test!</p></div>`;
      return;
    }

    dom.responsesList.innerHTML = state.responses
      .map(
        (item) => `
        <article class="card response-card">
          <div>
            <div class="response-head">
              <div>
                <h4>${escapeHtml(item.name)}</h4>
                <a href="mailto:${escapeHtml(item.email)}" class="response-email">${escapeHtml(item.email)}</a>
              </div>
              <button type="button" class="btn btn-danger btn-sm delete-resp-btn" data-id="${escapeHtml(item.id)}">
                Delete
              </button>
            </div>
            <p class="response-subject">${escapeHtml(item.subject)}</p>
            <p class="response-body">${escapeHtml(item.message)}</p>
          </div>
          <div class="response-foot">
            <span>🕒 ${escapeHtml(item.timestamp || item.isoTimestamp)}</span>
            <span>${escapeHtml(item.source || "localStorage JSON")}</span>
          </div>
        </article>
      `
      )
      .join("");
  }

  function updateDbIndicators() {
    dom.activeDbLabel.textContent = state.appsScriptUrl
      ? "Google Sheets via Apps Script (with localStorage JSON optimistic cache)"
      : "Chrome localStorage (JSON format) — set APPS_SCRIPT_URL in config.js to switch to Google Sheets";
  }

  function bindListeners() {
    dom.themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
    });

    dom.contactForm.addEventListener("submit", handleContactSubmit);
    dom.adminLoginForm.addEventListener("submit", handleAdminLogin);
    dom.adminLogoutBtn.addEventListener("click", handleAdminLogout);

    dom.togglePassBtn.addEventListener("click", () => {
      const isHidden = dom.adminPass.type === "password";
      dom.adminPass.type = isHidden ? "text" : "password";
      dom.togglePassBtn.textContent = isHidden ? "Hide" : "Show";
    });

    dom.responsesList.addEventListener("click", async (e) => {
      const btn = e.target.closest(".delete-resp-btn");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const idx = state.responses.findIndex((r) => r.id === id);
      if (idx === -1) return;

      const removed = state.responses[idx];
      // Optimistic delete
      state.responses.splice(idx, 1);
      saveResponsesToLocalStorage();
      renderResponses();

      if (state.appsScriptUrl && removed.source === "Google Sheets") {
        try {
          await postToAppsScript({ action: "delete", token: state.adminToken, id });
        } catch (err) {
          state.responses.splice(idx, 0, removed);
          saveResponsesToLocalStorage();
          renderResponses();
          dom.responsesSourceNote.textContent = `Delete failed on Google Sheets: ${err.message}`;
        }
      }
    });

    dom.syncSheetsBtn.addEventListener("click", () => {
      if (state.appsScriptUrl) {
        fetchResponsesFromSheets();
      } else {
        state.responses = loadResponsesFromLocalStorage();
        renderResponses();
      }
    });

    dom.viewJsonBtn.addEventListener("click", () => {
      dom.jsonPreview.textContent = JSON.stringify(state.responses, null, 2);
      dom.jsonModal.classList.remove("is-hidden");
    });

    dom.closeJsonModal.addEventListener("click", () => {
      dom.jsonModal.classList.add("is-hidden");
    });
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  init();
})();
