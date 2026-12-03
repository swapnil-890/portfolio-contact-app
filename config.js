/**
 * Portfolio Contact Database Configuration
 * ----------------------------------------
 * Leave APPS_SCRIPT_URL empty ("") to use Chrome localStorage in JSON format.
 * Set APPS_SCRIPT_URL to your Google Apps Script /exec endpoint to use Google Sheets as the database.
 */
window.PORTFOLIO_CONFIG = {
  APPS_SCRIPT_URL: "",
  ADMIN_AUTH: {
    username: "admin",
    password: "admin123"
  },
  STORAGE_KEYS: {
    THEME: "portfolio_theme_preference",
    RESPONSES_JSON: "portfolio_contact_responses_json",
    APPS_SCRIPT_URL: "portfolio_apps_script_url",
    ADMIN_LOGGED_IN: "portfolio_admin_authenticated"
  }
};
