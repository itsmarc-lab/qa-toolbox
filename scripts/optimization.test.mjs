import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "vite";

let server, lcs, createZoneFormatters, wall, fromWall, compare, offset, toGif;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ lcs } = await server.ssrLoadModule("/src/tools/TextDiff.jsx"));
  ({ createZoneFormatters, wall, fromWall, compare, offset } = await server.ssrLoadModule("/src/tools/TimeZone.jsx"));
  ({ toGif } = await server.ssrLoadModule("/src/tools/ImageGen.jsx"));
});
after(async () => { if (server) await server.close(); });

function referenceLcs(x, y, key = (s) => s) {
  const a = x.map(key), b = y.map(key);
  const table = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
    table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out = [];
  for (let i = 0, j = 0; i < x.length || j < y.length;) {
    if (i < x.length && j < y.length && a[i] === b[j]) out.push([" ", x[i++], y[j++]]);
    else if (i < x.length && (j >= y.length || table[i + 1][j] >= table[i][j + 1])) out.push(["-", x[i++]]);
    else out.push(["+", undefined, y[j++]]);
  }
  return out;
}

test("compact diff table preserves edit ordering, including ties and empty inputs", () => {
  const samples = [[], ["a"], ["a", "a"], ["a", "b", "c"], ["b", "A", "b"], ["😀", "a", "😀"]];
  for (const left of samples) for (const right of samples) for (const key of [(s) => s, (s) => s.toLowerCase()]) {
    assert.deepEqual(lcs(left, right, key), referenceLcs(left, right, key));
  }
});

function referenceWall(date, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(date).map((part) => [part.type, +part.value]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function referenceFromWall(value, zone) {
  const guess = Date.parse(value + "Z");
  let time = guess;
  for (let i = 0; i < 2; i++) time = guess - (referenceWall(new Date(time), zone) - Math.floor(time / 1000) * 1000);
  return new Date(time);
}

test("reused time-zone formatters preserve offsets, clock formats and DST behavior", () => {
  const zones = ["UTC", "Asia/Manila", "Asia/Kathmandu", "America/New_York", "Australia/Adelaide"];
  const dates = ["2026-03-08T06:59:59Z", "2026-03-08T07:00:00Z", "2026-11-01T06:00:00Z", "2028-02-29T23:59:59Z"];
  for (const clock of ["12-hour", "24-hour"]) for (const zone of zones) {
    const formats = createZoneFormatters(zone, clock);
    for (const value of dates) {
      const date = new Date(value), base = referenceWall(date, "Asia/Manila"), local = referenceWall(date, zone);
      const hours = (local - base) / 36e5, days = Math.floor(local / 864e5) - Math.floor(base / 864e5);
      const expectedDisplay = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: clock === "24-hour" ? "h23" : "h12", weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short" }).format(date);
      const expectedOffset = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(date).find((part) => part.type === "timeZoneName").value.replace(/^GMT/, "UTC");
      assert.equal(wall(date, formats), local);
      assert.equal(formats.display.format(date), expectedDisplay);
      assert.equal(offset(date, formats), expectedOffset);
      assert.deepEqual(compare(date, base, formats), {
        hours: hours ? `${Math.abs(hours)} hours ${hours > 0 ? "ahead" : "behind"}` : "Same time",
        days: days ? `${Math.abs(days)} day ${days > 0 ? "ahead" : "behind"}` : "Same day",
      });
    }
    for (const value of ["2026-03-08T01:30:00", "2026-03-08T02:30:00", "2026-11-01T01:30:00"]) {
      assert.equal(fromWall(value, formats).getTime(), referenceFromWall(value, zone).getTime());
    }
  }
});

test("on-demand GIF encoding produces an image with the original dimensions", async () => {
  const canvas = { width: 2, height: 1, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]) }) }) };
  const blob = await toGif(canvas);
  const data = new Uint8Array(await blob.arrayBuffer());
  assert.equal(blob.type, "image/gif");
  assert.equal(new TextDecoder().decode(data.slice(0, 6)), "GIF89a");
  assert.equal(data[6] + 256 * data[7], 2);
  assert.equal(data[8] + 256 * data[9], 1);
});
