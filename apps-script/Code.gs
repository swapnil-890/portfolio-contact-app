/**
 * Google Apps Script Backend for Project 2: Resume/Portfolio Contact Me Portal
 * -----------------------------------------------------------------------------
 * Security:
 * - Admin credentials live ONLY in Script Properties (PropertiesService), never in code.
 * - Configure in Apps Script Editor: Project Settings -> Script Properties:
 *     ADMIN_USERNAME = <your-admin-username>
 *     ADMIN_PASSWORD = <your-strong-password>
 *   (Or run setupAdminCredentials("user", "password") once to save a SHA-256 hash.)
 * - Reading responses (action="list") and deleting rows (action="delete") require a
 *   valid short-lived session token issued by action="login" and checked via CacheService.
 */

const SHEET_NAME = "ContactResponses";
const TOKEN_TTL_SECONDS = 7200; // 2 hours
const HEADERS = ["ID", "Name", "Email", "Subject", "Message", "Timestamp", "ISO Timestamp"];

function setupAdminCredentials(username, password) {
  if (!username || !password) {
    throw new Error("Both username and password are required.");
  }
  PropertiesService.getScriptProperties().setProperties({
    ADMIN_USERNAME: String(username).trim(),
    ADMIN_PASSWORD_HASH: sha256Hex_(String(password))
  });
}

function sha256Hex_(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map((b) => ("0" + ((b & 0xff).toString(16))).slice(-2)).join("");
}

function verifyAdminCredentials_(username, password) {
  const props = PropertiesService.getScriptProperties();
  const storedUser = props.getProperty("ADMIN_USERNAME");
  const storedHash = props.getProperty("ADMIN_PASSWORD_HASH");
  const storedPlain = props.getProperty("ADMIN_PASSWORD");

  if (!storedUser || (!storedHash && !storedPlain)) {
    return { ok: false, reason: "Admin credentials are not configured in Script Properties." };
  }

  const userOk = String(username || "").trim() === storedUser;
  const passOk = storedHash
    ? sha256Hex_(String(password || "")) === storedHash
    : String(password || "") === storedPlain;

  if (!userOk || !passOk) {
    return { ok: false, reason: "Invalid admin username or password." };
  }
  return { ok: true };
}

function issueAdminToken_() {
  const token = Utilities.getUuid() + "-" + Utilities.getUuid();
  CacheService.getScriptCache().put("PORTFOLIO_ADMIN_" + token, "valid", TOKEN_TTL_SECONDS);
  return token;
}

function isValidAdminToken_(token) {
  if (!token) return false;
  return CacheService.getScriptCache().get("PORTFOLIO_ADMIN_" + String(token)) === "valid";
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sheet;
}

function outputJson_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || "health";
    if (action !== "list") {
      return outputJson_({ status: "ok", message: "Portfolio Contact API is live." });
    }

    const token = e && e.parameter && e.parameter.token;
    if (!isValidAdminToken_(token)) {
      return outputJson_({ status: "error", code: "UNAUTHORIZED", message: "Unauthorized: admin login required." });
    }

    const sheet = getSheet_();
    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) {
      return outputJson_({ status: "ok", responses: [] });
    }

    const responses = values.slice(1).map((row) => ({
      id: String(row[0] || ""),
      name: String(row[1] || ""),
      email: String(row[2] || ""),
      subject: String(row[3] || ""),
      message: String(row[4] || ""),
      timestamp: String(row[5] || ""),
      isoTimestamp: String(row[6] || "")
    })).reverse();

    return outputJson_({ status: "ok", responses: responses });
  } catch (err) {
    return outputJson_({ status: "error", message: err.message });
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = payload.action || "submit";

    if (action === "login") {
      const check = verifyAdminCredentials_(payload.username, payload.password);
      if (!check.ok) {
        return outputJson_({ status: "error", code: "UNAUTHORIZED", message: check.reason });
      }
      return outputJson_({ status: "ok", token: issueAdminToken_() });
    }

    if (action === "logout") {
      if (payload.token) {
        CacheService.getScriptCache().remove("PORTFOLIO_ADMIN_" + String(payload.token));
      }
      return outputJson_({ status: "ok" });
    }

    const sheet = getSheet_();

    // Public Contact Me form submission
    if (action === "submit") {
      const r = payload.response || payload;
      if (!r.name || !r.email || !r.message) {
        return outputJson_({ status: "error", message: "Missing required contact fields." });
      }
      const now = new Date();
      sheet.appendRow([
        r.id || "MSG-" + now.getTime(),
        r.name,
        r.email,
        r.subject || "Portfolio Inquiry",
        r.message,
        r.timestamp || now.toLocaleString(),
        r.isoTimestamp || now.toISOString()
      ]);
      return outputJson_({ status: "ok", saved: true });
    }

    // Admin-protected delete
    if (!isValidAdminToken_(payload.token)) {
      return outputJson_({ status: "error", code: "UNAUTHORIZED", message: "Unauthorized: valid admin session required." });
    }

    if (action === "delete") {
      const targetId = payload.id;
      const rows = sheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(targetId)) {
          sheet.deleteRow(i + 1);
          return outputJson_({ status: "ok", deletedId: targetId });
        }
      }
      return outputJson_({ status: "error", message: "Response ID not found." });
    }

    return outputJson_({ status: "error", message: "Unsupported action." });
  } catch (err) {
    return outputJson_({ status: "error", message: err.message });
  }
}
