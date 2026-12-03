/**
 * Portfolio Contact Database Configuration
 * ----------------------------------------
 * Leave APPS_SCRIPT_URL empty ("") to use Chrome localStorage in JSON format.
 * Set APPS_SCRIPT_URL to your deployed Google Apps Script /exec endpoint to use Google Sheets.
 * Admin credentials for Google Sheets mode live strictly in Apps Script Script Properties.
 */
window.PORTFOLIO_CONFIG = {
  APPS_SCRIPT_URL: "",
  STORAGE_KEYS: {
    THEME: "portfolio_theme_preference",
    RESPONSES_JSON: "portfolio_contact_responses_json",
    ADMIN_TOKEN: "portfolio_admin_token",
    LOCAL_AUTH: "portfolio_local_auth_hash"
  }
};
