var assert = require("assert");
var logs = require("./logs.js");

assert.strictEqual(logs.crc32(Buffer.from("123456789")), 0xCBF43926);

var custom = logs.parseText("log v1\n1.25\t3200\t48.5\n2\tnan\t\n", "shots.txt");
assert.strictEqual(custom.format, "log v1");
assert.strictEqual(custom.feeds.length, 2);
assert.strictEqual(custom.feeds[0].seconds, 1.25);
assert.strictEqual(custom.feeds[0].rpm, 3200);
assert.strictEqual(custom.feeds[0].inches, 48.5);
assert.strictEqual(custom.feeds[1].rpm, null);

var shop = logs.parseText("v1\nC\t1\t0\tA\tnote\tfalse\t16461\tB\nS\t9\t1\ton\tin\t2800\t40\t12.5\n", "shots.txt");
assert.strictEqual(shop.format, "shop v1");
assert.strictEqual(shop.feeds.length, 1);
assert.strictEqual(shop.feeds[0].rpm, 2800);
assert.strictEqual(shop.feeds[0].inches, 40);
assert.strictEqual(shop.feeds[0].seconds, 12.5);

var csv = logs.parseText("Timestamp,MotorRpm,HiveInches\n0.4,3000,50\n3.2,3100,62\n", "match.csv");
assert.strictEqual(csv.format, "csv");
assert.strictEqual(csv.feeds.length, 2);
assert.strictEqual(csv.feeds[1].seconds, 3.2);
assert.strictEqual(csv.feeds[1].inches, 62);

var flagged = logs.parseText("time,rpm,inches,index\n0,3000,40,0\n1.5,3000,48,1\n1.6,3000,48,0\n4,2900,55,1\n", "series.csv");
assert.strictEqual(flagged.feeds.length, 2);
assert.strictEqual(flagged.feeds[0].seconds, 1.5);
assert.strictEqual(flagged.feeds[1].rpm, 2900);

var columns = logs.parseText("8.5 3300 44\n", "loose.txt");
assert.strictEqual(columns.format, "columns");
assert.strictEqual(columns.feeds[0].inches, 44);

var wpilog = buildWpi();
var wpi = logs.parseBytes(wpilog, "session.wpilog");
assert.strictEqual(wpi.format, "wpilog");
assert.strictEqual(wpi.feeds.length, 1);
assert.strictEqual(wpi.feeds[0].seconds, 1.5);
assert.strictEqual(wpi.feeds[0].rpm, 3000);
assert.strictEqual(wpi.feeds[0].inches, 48);

var seriesOnly = buildWpiSeries();
var series = logs.parseBytes(seriesOnly, "session.wpilog");
assert.strictEqual(series.format, "wpilog");
assert.strictEqual(series.feeds.length, 0);
assert.ok(/ActiveRpm/.test(series.note));

var tlog = buildTlog();
var trace = logs.parseBytes(tlog, "session.tlog");
assert.strictEqual(trace.format, "tlog");
assert.strictEqual(trace.feeds.length, 1);
assert.strictEqual(trace.feeds[0].seconds, 2);
assert.strictEqual(trace.feeds[0].rpm, 2800);
assert.strictEqual(trace.feeds[0].inches, 36);

var unknown = logs.parseText("hello from the robot controller\n", "robotControllerLog.txt");
assert.strictEqual(unknown.feeds.length, 0);
assert.strictEqual(unknown.format, "");

console.log("logs.test.js passed");

function buildWpi() {
  var chunks = [Buffer.from("WPILOG"), u16(0x0100), u32(0)];
  chunks.push(record(0, 0, startPayload(1, "Index", "boolean")));
  chunks.push(record(0, 0, startPayload(2, "MotorTargetRpm", "double")));
  chunks.push(record(0, 0, startPayload(3, "HiveIn", "double")));
  chunks.push(record(2, 0, f64(3000)));
  chunks.push(record(3, 0, f64(48)));
  chunks.push(record(1, 1500000, Buffer.from([1])));
  return Buffer.concat(chunks);
}

function buildWpiSeries() {
  var chunks = [Buffer.from("WPILOG"), u16(0x0100), u32(0)];
  chunks.push(record(0, 0, startPayload(1, "Mechanisms/Launcher/ActiveRpm", "double")));
  chunks.push(record(1, 0, f64(2400)));
  chunks.push(record(1, 20000, f64(2410)));
  return Buffer.concat(chunks);
}

function startPayload(id, name, type) {
  return Buffer.concat([
    Buffer.from([0]),
    u32(id),
    u32(Buffer.byteLength(name)),
    Buffer.from(name),
    u32(Buffer.byteLength(type)),
    Buffer.from(type),
    u32(0)
  ]);
}

function record(id, timestamp, payload) {
  var bit = 0 | (0 << 2) | (3 << 4);
  var head = Buffer.alloc(1 + 1 + 1 + 4);
  head.writeUInt8(bit, 0);
  head.writeUInt8(id, 1);
  head.writeUInt8(payload.length, 2);
  head.writeUInt32LE(timestamp, 3);
  return Buffer.concat([head, payload]);
}

function buildTlog() {
  var rpm = tlogRecord("Mechanisms/Launcher/MotorTargetRpm", 3, f64(2800), 0);
  var inches = tlogRecord("Mechanisms/Launcher/HiveIn", 3, f64(36), 0);
  var index = tlogRecord("Mechanisms/Launcher/Index", 1, Buffer.from([1]), 2000000000);
  var meta = Buffer.from("{}");
  return Buffer.concat([
    Buffer.from("TLOG"),
    u16(1),
    u16(0),
    u32(meta.length),
    meta,
    rpm,
    inches,
    index
  ]);
}

function tlogRecord(name, kind, value, nanos) {
  var body = Buffer.concat([
    Buffer.from([1]),
    i64(nanos),
    i64(0),
    i64(1),
    Buffer.from([0, 0, 0]),
    u16(0),
    tlogString("test"),
    tlogString(name),
    tlogString(""),
    tlogString(""),
    Buffer.from([kind]),
    value
  ]);
  var crc = logs.crc32(body);
  var wrapped = Buffer.alloc(8);
  wrapped.writeInt32LE(body.length, 0);
  wrapped.writeUInt32LE(crc, 4);
  return Buffer.concat([wrapped, body]);
}

function tlogString(text) {
  var bytes = Buffer.from(text);
  var out = Buffer.alloc(2 + bytes.length);
  out.writeUInt16LE(bytes.length, 0);
  bytes.copy(out, 2);
  return out;
}

function u16(n) {
  var b = Buffer.alloc(2);
  b.writeUInt16LE(n, 0);
  return b;
}

function u32(n) {
  var b = Buffer.alloc(4);
  b.writeUInt32LE(n >>> 0, 0);
  return b;
}

function i64(n) {
  var b = Buffer.alloc(8);
  var lo = n >>> 0;
  var hi = Math.floor(n / 0x100000000);
  b.writeUInt32LE(lo, 0);
  b.writeInt32LE(hi, 4);
  return b;
}

function f64(n) {
  var b = Buffer.alloc(8);
  b.writeDoubleLE(n, 0);
  return b;
}
