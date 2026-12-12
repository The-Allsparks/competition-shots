function doPost(e) {
  try {
    var raw = "";
    if (e && e.parameter && e.parameter.payload) raw = e.parameter.payload;
    else if (e && e.postData && e.postData.contents) raw = e.postData.contents;
    var data = JSON.parse(raw);
    appendRows(data.rows || []);
    return ContentService.createTextOutput("ok");
  } catch (err) {
    return ContentService.createTextOutput(String(err));
  }
}

function saveSynced(rows) {
  appendRows(rows || []);
}

function appendRows(rows) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var wanted = ["team", "run", "driver", "driver2", "details", "shot", "aim", "stay", "quality", "rpm", "inches", "teleop"];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(wanted);
  }
  var width = Math.max(sheet.getLastColumn(), 1);
  var header = sheet.getRange(1, 1, 1, width).getValues()[0];
  for (var w = 0; w < wanted.length; w++) {
    var found = false;
    for (var h = 0; h < header.length; h++) {
      if (header[h] === wanted[w]) found = true;
    }
    if (!found) {
      sheet.getRange(1, header.length + 1).setValue(wanted[w]);
      header.push(wanted[w]);
    }
  }
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var line = [];
    for (var c = 0; c < header.length; c++) {
      var value = row[header[c]];
      line.push(value === undefined || value === null ? "" : value);
    }
    sheet.appendRow(line);
  }
}

function doGet() {
  return HtmlService.createHtmlOutput(
    "<p>The competition page is <a href=\"https://the-allsparks.github.io/competition-shots/\">https://the-allsparks.github.io/competition-shots/</a>.</p>"
  );
}
