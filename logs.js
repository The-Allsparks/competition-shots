/**
 * Reads a robot log into one row per shot: seconds, rpm, inches.
 *
 * Custom logs are the shot list from BumbleBee Shots (`log v1`) and the
 * shop file (`v1` with S rows). Default logs are TRACE `.tlog`, WPILOG
 * `.wpilog`, and a CSV. A time series is not a shot list. A shot row is
 * taken from a shot, index, or feed channel, or from a short CSV.
 */
(function (root) {
  var RPM_RANK = [
    /ActiveRpm/i,
    /MotorTargetRpm/i,
    /HoldRpm/i,
    /WheelTargetRpm/i,
    /ShotRpm/i,
    /RightMotorRpm/i,
    /Rpm/i
  ];

  function utf8(bytes) {
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    var text = "";
    for (var i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i] & 0xFF);
    return text;
  }

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c = (c ^ bytes[i]) >>> 0;
      for (var k = 0; k < 8; k++) {
        var mask = -(c & 1);
        c = ((c >>> 1) ^ (0xEDB88320 & mask)) >>> 0;
      }
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function starts(bytes, magic) {
    if (!bytes || bytes.length < magic.length) return false;
    for (var i = 0; i < magic.length; i++) {
      if (bytes[i] !== magic.charCodeAt(i)) return false;
    }
    return true;
  }

  function empty(note) {
    return { format: "", feeds: [], note: note, text: null };
  }

  function num(value) {
    if (value == null) return null;
    var text = String(value).replace(/^\s+|\s+$/g, "").replace(/^"|"$/g, "");
    if (!text || text.toLowerCase() === "nan") return null;
    var n = Number(text);
    return isFinite(n) ? n : null;
  }

  function parseText(text, name) {
    var raw = String(text || "").replace(/^\uFEFF/, "");
    var lines = raw.split(/\n/);
    var first = firstLine(lines);
    var result;
    if (first === "log v1") result = customLog(lines);
    else if (first === "v1" || hasShopRow(lines)) result = shopLog(lines);
    else if (looksLikeTable(lines, name)) result = tableLog(lines);
    else if (looksLikeColumns(lines)) result = columnLog(lines);
    else {
      result = empty("This text is not a shot log. Paste the log from BumbleBee Shots, or choose a .tlog, .wpilog, or CSV.");
    }
    result.text = raw;
    return result;
  }

  function parseBytes(bytes, name) {
    var data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
    if (starts(data, "WPILOG")) return parseWpi(data);
    if (starts(data, "TLOG")) return parseTlog(data);
    return parseText(utf8(data), name || "");
  }

  function firstLine(lines) {
    for (var i = 0; i < lines.length; i++) {
      var trim = lines[i].replace(/[\r]/g, "").replace(/^\s+|\s+$/g, "");
      if (trim) return trim;
    }
    return "";
  }

  function hasShopRow(lines) {
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\r/g, "");
      if (line.charAt(0) === "S" && line.indexOf("\t") > 0) return true;
    }
    return false;
  }

  function customLog(lines) {
    var feeds = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\r/g, "");
      var trim = line.replace(/^\s+|\s+$/g, "");
      if (!trim || trim === "log v1") continue;
      var parts = splitFields(line);
      if (parts.length < 2) continue;
      feeds.push({
        seconds: num(parts[0]),
        rpm: num(parts[1]),
        inches: parts.length > 2 ? num(parts[2]) : null
      });
    }
    return { format: "log v1", feeds: feeds, note: "Custom shot log.", text: null };
  }

  function shopLog(lines) {
    var feeds = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\r/g, "");
      var trim = line.replace(/^\s+|\s+$/g, "");
      if (!trim || trim === "v1") continue;
      if (line.charAt(0) !== "S" || line.indexOf("\t") < 0) continue;
      var parts = line.split("\t");
      feeds.push({
        rpm: num(parts[5]),
        inches: num(parts[6]),
        seconds: parts.length > 7 ? num(parts[7]) : null
      });
    }
    return { format: "shop v1", feeds: feeds, note: "Shop shot file.", text: null };
  }

  function looksLikeTable(lines, name) {
    if (name && /\.csv$/i.test(name)) return true;
    var header = firstLine(lines);
    if (!/[A-Za-z]/.test(header)) return false;
    if (header.indexOf(",") < 0 && header.indexOf("\t") < 0 && header.indexOf(";") < 0) return false;
    return /time|stamp|second|teleop|rpm|inch|hive|distance|range/i.test(header);
  }

  function looksLikeColumns(lines) {
    var rows = 0;
    for (var i = 0; i < lines.length; i++) {
      var trim = lines[i].replace(/\r/g, "").replace(/^\s+|\s+$/g, "");
      if (!trim) continue;
      if (/[A-Za-z]/.test(trim) && !/\bnan\b/i.test(trim)) return false;
      var parts = splitFields(trim);
      if (parts.length < 2 || parts.length > 3) return false;
      if (num(parts[0]) == null && parts[0].toLowerCase() !== "nan") return false;
      rows++;
    }
    return rows > 0;
  }

  function splitFields(line) {
    if (line.indexOf("\t") >= 0) return line.split("\t");
    if (line.indexOf(",") >= 0) return line.split(",");
    return line.replace(/^\s+|\s+$/g, "").split(/\s+/);
  }

  function delimiter(lines) {
    var commas = 0;
    var tabs = 0;
    var semis = 0;
    for (var i = 0; i < lines.length && i < 8; i++) {
      commas += (lines[i].match(/,/g) || []).length;
      tabs += (lines[i].match(/\t/g) || []).length;
      semis += (lines[i].match(/;/g) || []).length;
    }
    if (tabs >= commas && tabs >= semis && tabs > 0) return "\t";
    if (semis > commas) return ";";
    return ",";
  }

  function tableLog(lines) {
    var sep = delimiter(lines);
    var header = null;
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
      var trim = lines[i].replace(/\r/g, "").replace(/^\s+|\s+$/g, "");
      if (!trim) continue;
      var cells = trim.split(sep);
      for (var c = 0; c < cells.length; c++) cells[c] = cells[c].replace(/^"|"$/g, "").replace(/^\s+|\s+$/g, "");
      if (!header) {
        header = cells;
        continue;
      }
      rows.push(cells);
    }
    if (!header) return empty("The CSV has no header.");
    var timeCol = column(header, [/teleop/i, /timestamp/i, /^time$/i, /seconds/i, /^t$/i]);
    var rpmCol = column(header, [/rpm/i]);
    var inchCol = column(header, [/hive/i, /inch/i, /distance/i, /range/i], rpmCol);
    var flagCol = column(header, [/index/i, /accepted/i, /fired/i, /feed/i], rpmCol);
    if (rpmCol < 0 && timeCol < 0) {
      return empty("The CSV needs a time column and an rpm column.");
    }
    var samples = rows.map(function (cells, index) {
      return {
        t: timeCol >= 0 ? num(cells[timeCol]) : index,
        rpm: rpmCol >= 0 ? num(cells[rpmCol]) : null,
        inches: inchCol >= 0 ? num(cells[inchCol]) : null,
        flag: flagCol >= 0 ? num(cells[flagCol]) : null
      };
    });
    var feeds = [];
    if (flagCol >= 0) {
      var prev = false;
      for (var s = 0; s < samples.length; s++) {
        var on = samples[s].flag === 1;
        if (on && !prev) feeds.push(feedOf(samples[s].t, samples[s].rpm, samples[s].inches));
        prev = on;
      }
    } else if (shotTable(samples)) {
      for (var r = 0; r < samples.length; r++) {
        feeds.push(feedOf(timeCol >= 0 ? samples[r].t : null, samples[r].rpm, samples[r].inches));
      }
    }
    var note = feeds.length
      ? "CSV. " + feeds.length + " shot rows."
      : "CSV was read. It has no one-row-per-ball marks. Paste the log from BumbleBee Shots, or add a shot column.";
    return { format: "csv", feeds: feeds, note: note, text: null };
  }

  function shotTable(samples) {
    if (!samples.length || samples.length > 800) return false;
    var gaps = 0;
    var wide = 0;
    for (var i = 1; i < samples.length; i++) {
      if (samples[i].t == null || samples[i - 1].t == null) continue;
      gaps++;
      if (samples[i].t - samples[i - 1].t >= 0.15) wide++;
    }
    return gaps === 0 || wide * 2 >= gaps;
  }

  function columnLog(lines) {
    var feeds = [];
    for (var i = 0; i < lines.length; i++) {
      var trim = lines[i].replace(/\r/g, "").replace(/^\s+|\s+$/g, "");
      if (!trim || trim === "log v1") continue;
      var parts = splitFields(trim);
      if (parts.length < 2) continue;
      feeds.push({
        seconds: num(parts[0]),
        rpm: num(parts[1]),
        inches: parts.length > 2 ? num(parts[2]) : null
      });
    }
    return { format: "columns", feeds: feeds, note: "Three-column shot log.", text: null };
  }

  function column(header, patterns, skip) {
    for (var p = 0; p < patterns.length; p++) {
      for (var i = 0; i < header.length; i++) {
        if (i === skip) continue;
        if (patterns[p].test(header[i])) return i;
      }
    }
    return -1;
  }

  function feedOf(seconds, rpm, inches) {
    return { seconds: seconds, rpm: rpm, inches: inches };
  }

  function parseWpi(bytes) {
    if (bytes.length < 12) return { format: "wpilog", feeds: [], note: "WPILOG header is short.", text: null };
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var o = 8;
    var extra = view.getUint32(o, true);
    o += 4;
    if (extra > bytes.length - o) return { format: "wpilog", feeds: [], note: "WPILOG header is cut off.", text: null };
    o += extra;
    var entries = {};
    var channels = [];
    var byName = {};
    while (o + 1 <= bytes.length) {
      var bit = view.getUint8(o);
      o += 1;
      var idLen = (bit & 3) + 1;
      var sizeLen = ((bit >> 2) & 3) + 1;
      var tsLen = ((bit >> 4) & 7) + 1;
      if (idLen > 4) idLen = 4;
      if (o + idLen + sizeLen + tsLen > bytes.length) break;
      var id = readUint(view, o, idLen);
      o += idLen;
      var size = readUint(view, o, sizeLen);
      o += sizeLen;
      var ts = readUint(view, o, tsLen);
      o += tsLen;
      if (size > bytes.length - o) break;
      var payload = new DataView(bytes.buffer, bytes.byteOffset + o, size);
      o += size;
      if (id === 0) {
        if (size >= 5 && payload.getUint8(0) === 0) readStart(payload, entries);
        continue;
      }
      var entry = entries[id];
      if (!entry) continue;
      var value = readWpiValue(payload, entry.type);
      if (typeof value !== "number" && typeof value !== "boolean") continue;
      var channel = byName[entry.name];
      if (!channel) {
        channel = { name: entry.name, samples: [] };
        byName[entry.name] = channel;
        channels.push(channel);
      }
      channel.samples.push({ t: ts / 1e6, v: value });
    }
    return feedsFromChannels(channels, "wpilog", "WPILOG");
  }

  function readStart(payload, entries) {
    var name = readLenString(payload, 5);
    if (!name) return;
    var type = readLenString(payload, name.next);
    if (!type) return;
    entries[payload.getUint32(1, true)] = { name: name.text, type: type.text };
  }

  function readLenString(view, offset) {
    if (offset + 4 > view.byteLength) return null;
    var n = view.getUint32(offset, true);
    if (n > 1000000 || offset + 4 + n > view.byteLength) return null;
    var bytes = new Uint8Array(view.buffer, view.byteOffset + offset + 4, n);
    return { text: utf8(bytes), next: offset + 4 + n };
  }

  function readWpiValue(payload, type) {
    if (payload.byteLength < 1) return null;
    if (type === "boolean") return payload.getUint8(0) !== 0;
    if (type === "double" && payload.byteLength >= 8) return payload.getFloat64(0, true);
    if (type === "float" && payload.byteLength >= 4) return payload.getFloat32(0, true);
    if ((type === "int64" || type === "int") && payload.byteLength >= 8) return readInt64(payload, 0);
    return null;
  }

  function parseTlog(bytes) {
    if (bytes.length < 12) return { format: "tlog", feeds: [], note: "TLOG header is short.", text: null };
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var o = 8;
    var jsonLen = view.getUint32(o, true);
    o += 4;
    if (jsonLen > bytes.length - o) return { format: "tlog", feeds: [], note: "TLOG metadata is cut off.", text: null };
    o += jsonLen;
    var channels = [];
    var byName = {};
    while (o + 8 <= bytes.length) {
      var len = view.getInt32(o, true);
      o += 4;
      var crc = view.getUint32(o, true);
      o += 4;
      if (len < 0 || len > 65536 || o + len > bytes.length) break;
      var payloadBytes = bytes.subarray(o, o + len);
      o += len;
      if (crc32(payloadBytes) !== crc) break;
      var rec = decodeTlog(payloadBytes);
      if (!rec || (typeof rec.value !== "number" && typeof rec.value !== "boolean")) continue;
      var channel = byName[rec.name];
      if (!channel) {
        channel = { name: rec.name, samples: [] };
        byName[rec.name] = channel;
        channels.push(channel);
      }
      channel.samples.push({ t: rec.nanos / 1e9, v: rec.value });
    }
    return feedsFromChannels(channels, "tlog", "TRACE");
  }

  function decodeTlog(bytes) {
    if (bytes.length < 30) return null;
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var nanos = readInt64(view, 1);
    var p = 30;
    var source = readTlogString(view, p);
    if (!source) return null;
    var name = readTlogString(view, source.next);
    if (!name) return null;
    var units = readTlogString(view, name.next);
    if (!units) return null;
    var message = readTlogString(view, units.next);
    if (!message) return null;
    if (message.next >= view.byteLength) return null;
    var kind = view.getUint8(message.next);
    var value = readTlogValue(view, message.next + 1, kind);
    return { name: name.text, nanos: nanos, value: value };
  }

  function readTlogString(view, offset) {
    if (offset + 2 > view.byteLength) return null;
    var n = view.getUint16(offset, true);
    if (n > 8192 || offset + 2 + n > view.byteLength) return null;
    var bytes = new Uint8Array(view.buffer, view.byteOffset + offset + 2, n);
    return { text: utf8(bytes), next: offset + 2 + n };
  }

  function readTlogValue(view, offset, kind) {
    if (kind === 1 && offset < view.byteLength) return view.getUint8(offset) !== 0;
    if (kind === 2 && offset + 8 <= view.byteLength) return readInt64(view, offset);
    if (kind === 3 && offset + 8 <= view.byteLength) return view.getFloat64(offset, true);
    return null;
  }

  function readUint(view, offset, len) {
    if (len === 1) return view.getUint8(offset);
    if (len === 2) return view.getUint16(offset, true);
    if (len === 3) return view.getUint8(offset) + (view.getUint16(offset + 1, true) * 256);
    if (len === 4) return view.getUint32(offset, true);
    var lo = view.getUint32(offset, true);
    var hi = view.getUint32(offset + 4, true);
    return hi * 0x100000000 + lo;
  }

  function readInt64(view, offset) {
    var lo = view.getUint32(offset, true);
    var hi = view.getInt32(offset + 4, true);
    return hi * 0x100000000 + lo;
  }

  function feedsFromChannels(channels, format, label) {
    var busiest = 0;
    for (var i = 0; i < channels.length; i++) {
      if (channels[i].samples.length > busiest) busiest = channels[i].samples.length;
    }
    var edge = pickEdge(channels, busiest);
    var rpm = pickRpm(channels);
    var inches = pickInches(channels);
    var t0 = Infinity;
    for (var c = 0; c < channels.length; c++) {
      for (var s = 0; s < channels[c].samples.length; s++) {
        if (channels[c].samples[s].t < t0) t0 = channels[c].samples[s].t;
      }
    }
    if (!isFinite(t0)) t0 = 0;
    var feeds = [];
    if (edge) {
      for (var e = 0; e < edge.samples.length; e++) {
        var sample = edge.samples[e];
        feeds.push({
          seconds: round3(sample.t - t0),
          rpm: valueAt(rpm, sample.t),
          inches: valueAt(inches, sample.t)
        });
      }
    }
    var names = [];
    for (var n = 0; n < channels.length && names.length < 8; n++) names.push(channels[n].name);
    var note;
    if (!channels.length) {
      note = label + " was read. It has no numeric channels.";
    } else if (!feeds.length) {
      note = label + " was read (" + channels.length + " channels) and has no shot marks. Channels include " +
        names.join(", ") + ". Paste the log from BumbleBee Shots for one row per ball.";
    } else {
      note = label + ". " + feeds.length + " shot marks. Times are seconds from the first record in the file.";
    }
    return { format: format, feeds: feeds, note: note, text: null };
  }

  function pickEdge(channels, busiest) {
    var patterns = [/index/i, /accepted/i, /fired/i, /feed/i];
    var i;
    var p;
    for (p = 0; p < patterns.length; p++) {
      for (i = 0; i < channels.length; i++) {
        if (!patterns[p].test(channels[i].name) || !flagChannel(channels[i])) continue;
        var edges = rising(channels[i]);
        if (edges.length) return { samples: edges };
      }
    }
    for (i = 0; i < channels.length; i++) {
      var channel = channels[i];
      if (!sparseShot(channel, busiest)) continue;
      return { samples: channel.samples };
    }
    return null;
  }

  function flagChannel(channel) {
    if (!channel.samples.length) return false;
    for (var i = 0; i < channel.samples.length; i++) {
      var v = channel.samples[i].v;
      if (v !== true && v !== false && v !== 0 && v !== 1) return false;
    }
    return true;
  }

  function rising(channel) {
    var out = [];
    var prev = false;
    for (var i = 0; i < channel.samples.length; i++) {
      var on = channel.samples[i].v === true || channel.samples[i].v === 1;
      if (on && !prev) out.push(channel.samples[i]);
      prev = on;
    }
    return out;
  }

  function sparseShot(channel, busiest) {
    if (channel.samples.length < 1 || channel.samples.length > 500) return false;
    if (busiest > 0 && channel.samples.length * 5 >= busiest) return false;
    if (/rpm|trim|error|distance|inch|volt/i.test(channel.name)) return false;
    return /shot|index|accepted|fired|\bfeed\b/i.test(channel.name);
  }

  function pickRpm(channels) {
    var rank;
    var i;
    for (rank = 0; rank < RPM_RANK.length; rank++) {
      for (i = 0; i < channels.length; i++) {
        if (/Error|Trim|Velocity|Battery/i.test(channels[i].name)) continue;
        if (RPM_RANK[rank].test(channels[i].name)) return channels[i];
      }
    }
    return null;
  }

  function pickInches(channels) {
    var i;
    for (i = 0; i < channels.length; i++) {
      if (/HiveIn|HiveInch|inch/i.test(channels[i].name)) return channels[i];
    }
    for (i = 0; i < channels.length; i++) {
      if (!/distance|range/i.test(channels[i].name)) continue;
      if (hasBig(channels[i])) return channels[i];
    }
    return null;
  }

  function hasBig(channel) {
    for (var i = 0; i < channel.samples.length; i++) {
      if (typeof channel.samples[i].v === "number" && channel.samples[i].v > 12) return true;
    }
    return false;
  }

  function valueAt(channel, t) {
    if (!channel || !channel.samples.length) return null;
    var best = null;
    for (var i = 0; i < channel.samples.length; i++) {
      if (channel.samples[i].t <= t) best = channel.samples[i];
      else break;
    }
    if (!best) best = channel.samples[0];
    return typeof best.v === "number" ? best.v : null;
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  var api = { parseText: parseText, parseBytes: parseBytes, crc32: crc32 };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.AllsparksLogs = api;
  else if (root) root.AllsparksLogs = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
