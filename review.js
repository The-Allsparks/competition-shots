/* The shot picture shared by the match page and the sheet review.
   A filled ball stayed in. A ring bounced out. Color is where it went. */
(function (global) {
  var TELEOP = 120;

  function ensureStyle() {
    if (document.getElementById("allsparks-review-style")) return;
    var style = document.createElement("style");
    style.id = "allsparks-review-style";
    style.textContent = [
      ".rev { color: #f4f6fb; }",
      ".rev-teams { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }",
      ".rev-teams button { min-height: 0; font-size: 0.95rem; font-weight: 650; padding: 8px 12px; border-radius: 999px; border: 1px solid #3a4258; background: #181c28; color: #f4f6fb; cursor: pointer; }",
      ".rev-teams button.on { background: #1f6f8a; border-color: #1f6f8a; }",
      ".rev-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }",
      ".rev-stat { background: #12151e; border-radius: 12px; padding: 10px 8px; text-align: center; }",
      ".rev-stat b { display: block; font-size: 1.6rem; font-variant-numeric: tabular-nums; }",
      ".rev-stat span { display: block; color: #b7c0d4; font-size: 0.82rem; line-height: 1.3; margin-top: 2px; }",
      ".rev-drivers { color: #d5dced; margin: 10px 0 0; }",
      ".rev-note { background: #1c2433; border-radius: 12px; padding: 12px 14px; margin: 12px 0; line-height: 1.4; }",
      ".rev-note p { margin: 0 0 8px; }",
      ".rev-note p:last-child { margin: 0; }",
      ".rev h3 { font-size: 1rem; margin: 16px 0 6px; font-weight: 650; }",
      ".rev-legend { color: #b7c0d4; font-size: 0.9rem; margin: 6px 0 0; }",
      ".rev-swatch { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin: 0 4px 0 10px; vertical-align: -1px; }",
      ".rev-swatch.f { background: #3dce7a; }",
      ".rev-swatch.r { background: transparent; border: 3px solid #3dce7a; width: 8px; height: 8px; }",
      ".rev-board { width: 100%; height: auto; display: block; }",
      ".rev-lane { margin-top: 10px; }",
      ".rev-lane-name { color: #b7c0d4; font-size: 0.88rem; margin: 0 0 2px; }",
      ".rev-empty { color: #b7c0d4; margin: 0; }",
      "@media (max-width: 640px) { .rev-stats { grid-template-columns: 1fr 1fr; } .rev-stat b { font-size: 1.35rem; } }"
    ].join("\n");
    document.head.appendChild(style);
  }

  function text(value) {
    return String(value == null ? "" : value).replace(/^\s+|\s+$/g, "");
  }

  function esc(value) {
    return text(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function num(value) {
    if (value == null || value === "" || value === "nan") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function quality(aim, stay) {
    var aimScore = aim === "on" ? 1 : aim === "near" ? 0.5 : aim === "wide" ? 0 : null;
    var stayScore = stay === "in" ? 1 : stay === "out" ? 0 : null;
    if (aimScore == null || stayScore == null) return null;
    return (aimScore + stayScore) / 2;
  }

  function normalize(rows) {
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i] || {};
      var aim = text(row.aim);
      var stay = text(row.stay);
      if (row.skip || aim === "." || (!aim && !stay)) continue;
      out.push({
        team: text(row.team),
        run: text(row.run),
        driver: text(row.driver),
        driver2: text(row.driver2),
        details: text(row.details),
        shot: num(row.shot) == null ? i + 1 : num(row.shot),
        aim: aim,
        stay: stay,
        inches: num(row.inches),
        teleop: num(row.teleop != null ? row.teleop : row.seconds),
        quality: quality(aim, stay)
      });
    }
    return out;
  }

  function keyOf(name) {
    return text(name).toLowerCase();
  }

  function pct(part, whole) {
    if (!whole) return "—";
    return Math.round(100 * part / whole) + "%";
  }

  function mean(list) {
    var sum = 0;
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].quality == null) continue;
      sum += list[i].quality;
      n += 1;
    }
    return n ? sum / n : null;
  }

  function meanText(list) {
    var value = mean(list);
    if (value == null) return "—";
    return Math.round(value * 100) + "%";
  }

  function teamsOf(rows) {
    var seen = {};
    var list = [];
    for (var i = 0; i < rows.length; i++) {
      var name = rows[i].team || "";
      if (seen[name]) continue;
      seen[name] = true;
      list.push(name);
    }
    list.sort(function (a, b) {
      if (!a) return 1;
      if (!b) return -1;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    return list;
  }

  function filterTeam(rows, team) {
    if (!team) return rows;
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      if ((rows[i].team || "") === team) out.push(rows[i]);
    }
    return out;
  }

  function tally(rows) {
    var stayIn = 0;
    var stayMarked = 0;
    var on = 0;
    var aimMarked = 0;
    var full = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.stay === "in" || row.stay === "out") {
        stayMarked += 1;
        if (row.stay === "in") stayIn += 1;
      }
      if (row.aim === "on" || row.aim === "near" || row.aim === "wide") {
        aimMarked += 1;
        if (row.aim === "on") on += 1;
      }
      if (row.quality != null) full.push(row);
    }
    return { stayIn: stayIn, stayMarked: stayMarked, on: on, aimMarked: aimMarked, full: full };
  }

  function driversOf(rows) {
    var order = [];
    var map = {};
    function add(name, row) {
      var key = keyOf(name);
      if (!key) return;
      var bucket = map[key];
      if (!bucket) {
        bucket = { name: name, rows: [] };
        map[key] = bucket;
        order.push(bucket);
      }
      bucket.rows.push(row);
    }
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      add(row.driver, row);
      if (keyOf(row.driver2) && keyOf(row.driver2) !== keyOf(row.driver)) add(row.driver2, row);
    }
    order.sort(function (a, b) { return b.rows.length - a.rows.length; });
    return order;
  }

  function countWhere(rows, pred) {
    var n = 0;
    for (var i = 0; i < rows.length; i++) if (pred(rows[i])) n += 1;
    return n;
  }

  function advice(rows) {
    var full = [];
    for (var i = 0; i < rows.length; i++) if (rows[i].quality != null) full.push(rows[i]);
    if (!full.length) {
      return ["Mark where the ball went and whether it stayed in. The picture needs both."];
    }
    var onOut = countWhere(full, function (s) { return s.aim === "on" && s.stay === "out"; });
    var near = countWhere(full, function (s) { return s.aim === "near"; });
    var wide = countWhere(full, function (s) { return s.aim === "wide"; });
    var lines = [];
    if (onOut === 0 && near === 0 && wide === 0) {
      lines.push("Every marked ball stayed in the goal. Keep this setup and shoot it again before changing it.");
    } else if (onOut >= near && onOut >= wide) {
      lines.push("The biggest pile is on target and then back out. The aim is finding the goal. Work the arc and how long the shot is held.");
    } else if (wide >= near) {
      lines.push("The biggest pile is wide of the goal. Settle the robot and the aim before adding power.");
    } else {
      lines.push("The misses are close. A small aim change is worth more than more power.");
    }

    var extra = distanceLine(full) || endgameLine(full) || driverLine(rows);
    if (extra) lines.push(extra);
    return lines;
  }

  function distanceLine(full) {
    var withInches = [];
    for (var i = 0; i < full.length; i++) if (full[i].inches != null) withInches.push(full[i]);
    if (withInches.length < 6) return "";
    var sorted = withInches.slice().sort(function (a, b) { return a.inches - b.inches; });
    var mid = sorted[Math.floor(sorted.length / 2)].inches;
    var close = [];
    var far = [];
    for (var j = 0; j < withInches.length; j++) {
      if (withInches[j].inches <= mid) close.push(withInches[j]);
      else far.push(withInches[j]);
    }
    if (close.length < 3 || far.length < 3) return "";
    var closeMean = mean(close);
    var farMean = mean(far);
    if (farMean + 0.15 < closeMean) {
      return "Shots past " + Math.round(mid) + " inches are the weak ones. Practice that distance before moving the hood again.";
    }
    if (closeMean + 0.15 < farMean) {
      return "The longer shots are scoring. The closer ones are the ones to clean up.";
    }
    return "";
  }

  function endgameLine(full) {
    var early = [];
    var late = [];
    for (var i = 0; i < full.length; i++) {
      if (full[i].teleop == null) continue;
      if (full[i].teleop >= 90) late.push(full[i]);
      else early.push(full[i]);
    }
    if (early.length < 3 || late.length < 3) return "";
    if (mean(late) + 0.15 < mean(early)) {
      return "The last 30 seconds fall off. Shoot that stretch on purpose in the next practice.";
    }
    return "";
  }

  function driverLine(rows) {
    var drivers = driversOf(rows);
    var rated = [];
    for (var i = 0; i < drivers.length; i++) {
      var full = [];
      for (var j = 0; j < drivers[i].rows.length; j++) {
        if (drivers[i].rows[j].quality != null) full.push(drivers[i].rows[j]);
      }
      if (full.length >= 5) rated.push({ name: drivers[i].name, full: full, quality: mean(full) });
    }
    if (rated.length < 2) return "";
    rated.sort(function (a, b) { return a.quality - b.quality; });
    var low = rated[0];
    var high = rated[rated.length - 1];
    if (low.quality + 0.15 < high.quality) {
      return low.name + " is at " + Math.round(low.quality * 100) + "% and " +
        high.name + " is at " + Math.round(high.quality * 100) +
        "%. Watch " + low.name + "'s next run before changing the robot.";
    }
    return "";
  }

  function colorOf(aim) {
    if (aim === "on") return "#3dce7a";
    if (aim === "near") return "#e0a040";
    if (aim === "wide") return "#e06a6a";
    return "#8b93a7";
  }

  function ball(x, y, row) {
    var color = colorOf(row.aim);
    var label = "Ball " + row.shot + ", " + (row.aim || "unmarked") + ", " + (row.stay || "unmarked");
    if (row.stay === "out") {
      return "<circle cx=\"" + x + "\" cy=\"" + y + "\" r=\"10\" fill=\"#12151e\" stroke=\"" + color +
        "\" stroke-width=\"3\"><title>" + esc(label) + "</title></circle>";
    }
    return "<circle cx=\"" + x + "\" cy=\"" + y + "\" r=\"11\" fill=\"" + color + "\"><title>" +
      esc(label) + "</title></circle>";
  }

  function board(rows) {
    var zones = [
      { aim: "on", title: "On target", fill: "#143322" },
      { aim: "near", title: "Near miss", fill: "#3a2c12" },
      { aim: "wide", title: "Wide", fill: "#3a1818" }
    ];
    var grouped = [];
    var most = 1;
    for (var z = 0; z < zones.length; z++) {
      var list = [];
      for (var i = 0; i < rows.length; i++) if (rows[i].aim === zones[z].aim) list.push(rows[i]);
      grouped.push(list);
      if (list.length > most) most = list.length;
    }
    var colW = 210;
    var cell = 30;
    var cols = Math.max(1, Math.floor((colW - 24) / cell));
    var gridRows = Math.ceil(most / cols);
    var height = 52 + gridRows * cell + 16;
    var width = colW * 3 + 16;
    var svg = "<svg class=\"rev-board\" viewBox=\"0 0 " + width + " " + height + "\" role=\"img\" aria-label=\"Every ball, grouped by where it went\">";
    for (var c = 0; c < zones.length; c++) {
      var x0 = 8 + c * colW;
      var list = grouped[c];
      var stayed = countWhere(list, function (s) { return s.stay === "in"; });
      var left = countWhere(list, function (s) { return s.stay === "out"; });
      svg += "<rect x=\"" + x0 + "\" y=\"0\" width=\"" + (colW - 8) + "\" height=\"" + height +
        "\" rx=\"14\" fill=\"" + zones[c].fill + "\"/>";
      svg += "<text x=\"" + (x0 + 12) + "\" y=\"22\" fill=\"#f4f6fb\" font-size=\"15\" font-family=\"Segoe UI, sans-serif\">" +
        esc(zones[c].title) + "</text>";
      svg += "<text x=\"" + (x0 + 12) + "\" y=\"40\" fill=\"#d5dced\" font-size=\"12\" font-family=\"Segoe UI, sans-serif\">" +
        stayed + " stayed in · " + left + " bounced out</text>";
      for (var n = 0; n < list.length; n++) {
        var col = n % cols;
        var rowIndex = Math.floor(n / cols);
        var cx = x0 + 20 + col * cell;
        var cy = 64 + rowIndex * cell;
        svg += ball(cx, cy, list[n]);
      }
    }
    svg += "</svg>";
    return svg;
  }

  function clockLabel(seconds) {
    var s = Math.max(0, Math.round(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function lanes(rows) {
    var groups = [];
    var index = {};
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var id = (row.team || "") + "\n" + row.run + "\n" + row.details + "\n" + row.driver + "\n" + row.driver2;
      if (index[id] == null) {
        index[id] = groups.length;
        var who = row.driver || "";
        if (row.driver2 && keyOf(row.driver2) !== keyOf(row.driver)) {
          who = who ? who + " & " + row.driver2 : row.driver2;
        }
        var name = row.team || "No team number";
        if (who) name += " · " + who;
        if (row.details) name += " · " + row.details;
        groups.push({ name: name, rows: [] });
      }
      groups[index[id]].rows.push(row);
    }
    var timed = false;
    for (var t = 0; t < rows.length; t++) if (rows[t].teleop != null) timed = true;
    var html = "";
    for (var g = 0; g < groups.length; g++) html += lane(groups[g], timed);
    if (!timed) {
      html += "<p class=\"rev-legend\">No teleop time on these shots, so each match is drawn in the order the balls were taken.</p>";
    }
    return html;
  }

  function lane(group, timed) {
    var width = 720;
    var height = 58;
    var left = 28;
    var right = width - 16;
    var span = right - left;
    var svg = "<svg class=\"rev-board\" viewBox=\"0 0 " + width + " " + height + "\" role=\"img\" aria-label=\"When the balls were shot\">";
    svg += "<rect x=\"" + left + "\" y=\"16\" width=\"" + span + "\" height=\"8\" rx=\"4\" fill=\"#2a3144\"/>";
    if (timed) {
      var endX = left + span * (90 / TELEOP);
      svg += "<rect x=\"" + endX + "\" y=\"16\" width=\"" + (right - endX) + "\" height=\"8\" rx=\"4\" fill=\"#5c4a22\"/>";
    }
    var placed = [];
    var list = group.rows;
    for (var i = 0; i < list.length; i++) {
      var along;
      if (timed && list[i].teleop != null) along = Math.max(0, Math.min(TELEOP, list[i].teleop)) / TELEOP;
      else along = list.length === 1 ? 0.5 : i / (list.length - 1);
      var x = left + along * span;
      var y = 24;
      for (var p = 0; p < placed.length; p++) {
        if (Math.abs(placed[p].x - x) < 16 && Math.abs(placed[p].y - y) < 14) y = placed[p].y === 24 ? 12 : placed[p].y === 12 ? 36 : 24;
      }
      placed.push({ x: x, y: y });
      svg += ball(x, y, list[i]);
    }
    svg += "<text x=\"" + left + "\" y=\"54\" fill=\"#8b93a7\" font-size=\"11\" font-family=\"Segoe UI, sans-serif\">0:00</text>";
    svg += "<text x=\"" + (left + span / 2 - 12) + "\" y=\"54\" fill=\"#8b93a7\" font-size=\"11\" font-family=\"Segoe UI, sans-serif\">1:00</text>";
    svg += "<text x=\"" + (right - 28) + "\" y=\"54\" fill=\"#8b93a7\" font-size=\"11\" font-family=\"Segoe UI, sans-serif\">2:00</text>";
    svg += "</svg>";
    return "<div class=\"rev-lane\"><p class=\"rev-lane-name\">" + esc(group.name) + "</p>" + svg + "</div>";
  }

  function draw(root, all, selected, options) {
    var shown = filterTeam(all, selected);
    root.setAttribute("data-team", selected);
    if (!shown.length) {
      root.innerHTML = "<p class=\"rev-empty\">" + esc(options.empty || "No shots yet.") + "</p>";
      return;
    }
    var teams = teamsOf(all);
    var buttons = "";
    if (teams.length > 1) {
      buttons = "<div class=\"rev-teams\"><button type=\"button\" data-all=\"1\"" +
        (selected ? "" : " class=\"on\"") + ">All teams</button>";
      for (var t = 0; t < teams.length; t++) {
        var label = teams[t] || "No team number";
        buttons += "<button type=\"button\" data-pick=\"" + esc(teams[t]) + "\"" +
          (selected === teams[t] ? " class=\"on\"" : "") + ">" + esc(label) + "</button>";
      }
      buttons += "</div>";
    }
    var score = tally(shown);
    var stats = "<div class=\"rev-stats\">" +
      stat(String(shown.length), "balls") +
      stat(pct(score.stayIn, score.stayMarked), score.stayIn + " of " + score.stayMarked + " stayed in") +
      stat(pct(score.on, score.aimMarked), score.on + " of " + score.aimMarked + " on target") +
      stat(meanText(score.full), score.full.length + " fully marked") +
      "</div>";
    var drivers = driversOf(shown);
    var driverLineHtml = "";
    if (drivers.length) {
      var bits = [];
      for (var d = 0; d < drivers.length; d++) {
        bits.push(esc(drivers[d].name) + " " + meanText(drivers[d].rows) + " · " + drivers[d].rows.length + " balls");
      }
      driverLineHtml = "<p class=\"rev-drivers\">" + bits.join(" · ") + "</p>";
    }
    var notes = advice(shown);
    var noteHtml = "<div class=\"rev-note\">";
    for (var n = 0; n < notes.length; n++) noteHtml += "<p>" + esc(notes[n]) + "</p>";
    noteHtml += "</div>";
    var anyTime = false;
    for (var clock = 0; clock < shown.length; clock++) if (shown[clock].teleop != null) anyTime = true;
    var legend = "<p class=\"rev-legend\"><span class=\"rev-swatch f\"></span>stayed in<span class=\"rev-swatch r\"></span>bounced out" +
      " · green on target, amber near, red wide." +
      (anyTime ? " The dark band on the clock is the last 30 seconds." : "") + "</p>";
    root.innerHTML = buttons + stats + driverLineHtml + noteHtml +
      "<h3>Every ball</h3>" + board(shown) + legend +
      "<h3>When they were shot</h3>" + lanes(shown);
    var picks = root.querySelectorAll("[data-all], [data-pick]");
    for (var p = 0; p < picks.length; p++) {
      picks[p].onclick = function () {
        var next = this.getAttribute("data-all") === "1" ? "" : (this.getAttribute("data-pick") || "");
        draw(root, all, next, options);
      };
    }
  }

  function stat(value, caption) {
    return "<div class=\"rev-stat\"><b>" + esc(value) + "</b><span>" + esc(caption) + "</span></div>";
  }

  function mount(root, rows, options) {
    if (!root) return;
    ensureStyle();
    var all = normalize(rows || []);
    var selected = root.getAttribute("data-team") || "";
    if (selected) {
      var teams = teamsOf(all);
      var still = false;
      for (var i = 0; i < teams.length; i++) if (teams[i] === selected) still = true;
      if (!still) selected = "";
    }
    draw(root, all, selected, options || {});
  }

  global.AllsparksReview = { mount: mount };
})(window);
