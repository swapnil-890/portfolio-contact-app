(() => {
  "use strict";

  const CFG = window.PORTFOLIO_CONFIG;
  const KEYS = CFG.STORAGE_KEYS;

  const state = {
    responses: loadResponsesFromLocalStorage(),
    isAdmin: sessionStorage.getItem(KEYS.ADMIN_LOGGED_IN) === "true",
    appsScriptUrl: (localStorage.getItem(KEYS.APPS_SCRIPT_URL) ?? CFG.APPS_SCRIPT_URL).trim()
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
    adminLogoutBtn: document.getElementById("adminLogoutBtn"),

    responseCount: document.getElementById("responseCount"),
    responsesSourceNote: document.getElementById("responsesSourceNote"),
    responsesList: document.getElementById("responsesList"),
    syncSheetsBtn: document.getElementById("syncSheetsBtn"),
    sheetsSetupBtn: document.getElementById("sheetsSetupBtn"),
    viewJsonBtn: document.getElementById("viewJsonBtn"),

    sheetsModal: document.getElementById("sheetsModal"),
    appsScriptUrlInput: document.getElementById("appsScriptUrlInput"),
    cancelSheetsModal: document.getElementById("cancelSheetsModal"),
    saveSheetsModal: document.getElementById("saveSheetsModal"),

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

    if (state.appsScriptUrl) {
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
    // Stored explicitly in JSON format in localStorage
    localStorage.setItem(KEYS.RESPONSES_JSON, JSON.stringify(state.responses));
  }

  async function sendToGoogleSheets(entry) {
    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "submit", response: entry })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.status === "error") throw new Error(data.message || "Apps Script error");
    return data;
  }

  async function fetchResponsesFromSheets() {
    if (!state.appsScriptUrl) return;
    try {
      const sep = state.appsScriptUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${state.appsScriptUrl}${sep}action=list&t=${Date.now()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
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
        await sendToGoogleSheets(entry);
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
  // Admin Login Show/Hide Scenario (CSS .is-hidden + JS)
  // =========================================================================
  function handleAdminLogin(e) {
    e.preventDefault();
    const u = dom.adminUser.value.trim();
    const p = dom.adminPass.value;

    if (u === CFG.ADMIN_AUTH.username && p === CFG.ADMIN_AUTH.password) {
      state.isAdmin = true;
      sessionStorage.setItem(KEYS.ADMIN_LOGGED_IN, "true");
      dom.loginErrorMsg.textContent = "";
      dom.adminLoginForm.reset();
      updateAdminVisibility();
      if (state.appsScriptUrl) {
        fetchResponsesFromSheets();
      }
    } else {
      dom.loginErrorMsg.textContent = "Invalid credentials. Use admin / admin123.";
    }
  }

  function handleAdminLogout() {
    state.isAdmin = false;
    sessionStorage.removeItem(KEYS.ADMIN_LOGGED_IN);
    updateAdminVisibility();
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
      : "Chrome localStorage (JSON format) — configure Apps Script URL in Admin to switch to Google Sheets";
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

    dom.responsesList.addEventListener("click", (e) => {
      const btn = e.target.closest(".delete-resp-btn");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      state.responses = state.responses.filter((r) => r.id !== id);
      saveResponsesToLocalStorage();
      renderResponses();
    });

    dom.syncSheetsBtn.addEventListener("click", () => {
      if (state.appsScriptUrl) {
        fetchResponsesFromSheets();
      } else {
        state.responses = loadResponsesFromLocalStorage();
        renderResponses();
      }
    });

    dom.sheetsSetupBtn.addEventListener("click", () => {
      dom.appsScriptUrlInput.value = state.appsScriptUrl;
      dom.sheetsModal.classList.remove("is-hidden");
    });

    dom.cancelSheetsModal.addEventListener("click", () => {
      dom.sheetsModal.classList.add("is-hidden");
    });

    dom.saveSheetsModal.addEventListener("click", () => {
      state.appsScriptUrl = dom.appsScriptUrlInput.value.trim();
      localStorage.setItem(KEYS.APPS_SCRIPT_URL, state.appsScriptUrl);
      dom.sheetsModal.classList.add("is-hidden");
      updateDbIndicators();
      if (state.appsScriptUrl) {
        fetchResponsesFromSheets();
      } else {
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
