/**
 * Google Apps Script Backend for Project 2: Resume/Portfolio Contact Me Portal
 * -----------------------------------------------------------------------------
 * Receives Contact Me form submissions via doPost and serves them via doGet.
 */

const SHEET_NAME = "ContactResponses";
const HEADERS = ["ID", "Name", "Email", "Subject", "Message", "Timestamp", "ISO Timestamp"];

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
    const r = payload.response || payload;
    if (!r.name || !r.email || !r.message) {
      return outputJson_({ status: "error", message: "Missing required contact fields." });
    }

    const sheet = getSheet_();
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
  } catch (err) {
    return outputJson_({ status: "error", message: err.message });
  }
}
