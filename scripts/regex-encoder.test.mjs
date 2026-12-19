import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { after, before, test } from "node:test";
import vm from "node:vm";
import { createServer } from "vite";

let server, runRegex, validateRegex, regexWorkerSource, modes, signJwt, convertInput;
before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  ({ runRegex, validateRegex, regexWorkerSource } = await server.ssrLoadModule("/src/tools/Regex.jsx"));
  ({ MODES: modes, signJwt, convertInput } = await server.ssrLoadModule("/src/tools/Encoder.jsx"));
});
after(async () => { if (server) await server.close(); });

const regex = (p, f, t, extra = {}) => runRegex({ p, f, t, r: "", replaceMode: false, max: 1000, ...extra });

test("validates flags and patterns together", () => {
  assert.ok(validateRegex("a", "gg").flagError);
  assert.ok(validateRegex("a", "uv").flagError);
  assert.ok(validateRegex("[", "g").patternError);
  assert.equal(validateRegex("\\p{Letter}+", "gu").patternError, "");
});

test("reports actual matches and only marks a genuinely truncated result", () => {
  assert.match(regex("\\d+", "g", "Order 123, qty 4").out, /^2 match\(es\)\n/);
  assert.match(regex("a", "g", "a".repeat(1000)).out, /^1000 match\(es\)\n/);
  assert.match(regex("a", "g", "a".repeat(1001)).out, /^1000 match\(es\) \(limited\)/);
  assert.equal(regex("a", "", "aaa").count, 1);
  assert.equal(regex("a", "y", "ba").count, 0);
});

test("handles Unicode zero-width matches, captures, indices, and replacement", () => {
  const zero = regex("(?:)", "gu", "😀");
  assert.equal(zero.count, 2);
  assert.equal(zero.highlighted, "⟦⟧😀⟦⟧");
  const result = regex("(?<word>\\w+)", "dg", "one\ntwo", { r: "[$<word>]", replaceMode: true });
  assert.match(result.out, /Match 2 at 4 \(line 2, column 1\)/);
  assert.match(result.out, /Named word: two/);
  assert.match(result.out, /Named word indices: 4-7/);
  assert.match(result.out, /Replacement preview:\n\[one\]\n\[two\]/);
});

test("worker source runs the same logic and reports invalid expressions", () => {
  const messages = [], self = { postMessage: (value) => messages.push(value) };
  vm.runInNewContext(regexWorkerSource(), { self });
  self.onmessage({ data: { p: "a", f: "g", t: "aba", r: "", replaceMode: false, max: 1000 } });
  assert.equal(messages[0].count, 2);
  self.onmessage({ data: { p: "[", f: "g", t: "abc", r: "", replaceMode: false, max: 1000 } });
  assert.equal(messages[1].count, 0);
  assert.equal(messages[1].highlighted, "abc");
  assert.match(messages[1].out, /regular expression/i);
});

test("Base64 and Base32 round-trip UTF-8 and reject malformed input", () => {
  for (const [plain, encoded] of [["f", "MY======"], ["fo", "MZXQ===="], ["foo", "MZXW6==="], ["foob", "MZXW6YQ="], ["fooba", "MZXW6YTB"], ["foobar", "MZXW6YTBOI======"]]) {
    assert.equal(modes["Base32 Encode"](plain), encoded);
    assert.equal(modes["Base32 Decode"](encoded.toLowerCase().replace(/=+$/, "")), plain);
  }
  const sample = "\uFEFFHello 😀 café " + "x".repeat(10000);
  for (const format of ["Base64", "Base32"]) {
    const encoded = modes[`${format} Encode`](sample);
    assert.equal(modes[`${format} Decode`](encoded), sample);
  }
  assert.equal(modes["Base64 Decode"]("8J-YgA"), "😀");
  assert.throws(() => modes["Base64 Decode"]("%%%"));
  assert.throws(() => modes["Base64 Decode"]("/w=="));
  for (const invalid of ["A", "MY=====", "MZ======", "MY======A"]) {
    assert.throws(() => modes["Base32 Decode"](invalid));
  }
});

test("Base32 preserves standard bit grouping across varied UTF-8 lengths", () => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  for (let length = 0; length < 100; length++) {
    const input = "aé😀".repeat(length);
    const bits = Array.from(new TextEncoder().encode(input), (byte) => byte.toString(2).padStart(8, "0")).join("");
    const raw = (bits.match(/.{1,5}/g) || []).map((group) => alphabet[parseInt(group.padEnd(5, "0"), 2)]).join("");
    const expected = raw.padEnd(Math.ceil(raw.length / 8) * 8, "=");
    assert.equal(modes["Base32 Encode"](input), expected);
    assert.equal(modes["Base32 Decode"](expected), input);
  }
});

test("validates URL and byte-based formats without losing Unicode", () => {
  const sample = "\uFEFFHello 😀 / &";
  assert.equal(modes["URL Decode"](modes["URL Encode"](sample)), sample);
  assert.throws(() => modes["URL Decode"]("%E0%A4%A"));
  for (const [encode, decode] of [["Text to Hex", "Hex to Text"], ["Text to Binary", "Binary to Text"], ["Text to Octal", "Octal to Text"], ["Text to ASCII Codes", "ASCII Codes to Text"]]) {
    assert.equal(modes[decode](modes[encode](sample)), sample);
  }
  for (const [mode, input] of [["Hex to Text", "F"], ["Hex to Text", "GG"], ["Binary to Text", "101"], ["Octal to Text", "400"], ["Hex to Text", "ff"], ["ASCII Codes to Text", "1e2"], ["ASCII Codes to Text", "0x41"], ["ASCII Codes to Text", "256"]]) {
    assert.throws(() => modes[mode](input), `${mode}: ${input}`);
  }
});

test("does not mistake valid decoded text for an error message", () => {
  const encoded = modes["Base64 Encode"]("Invalid input: example");
  assert.deepEqual(convertInput("Base64 Decode", encoded), { out: "Invalid input: example", error: "" });
  const invalid = convertInput("Base64 Decode", "%%%");
  assert.match(invalid.error, /^Invalid input:/);
  assert.equal(invalid.out, invalid.error);
});

test("validates Unicode escapes and unsupported Morse characters", () => {
  const sample = "Hello 😀";
  assert.equal(modes["Unicode Unescape"](modes["Unicode Escape"](sample)), sample);
  for (const invalid of ["\\uXYZ1", "\\u{110000}", "\\u{12", "\\u123"]) {
    assert.throws(() => modes["Unicode Unescape"](invalid));
  }
  assert.equal(modes["Morse to Text"](modes["Text to Morse"]("SOS 2")), "SOS 2");
  assert.throws(() => modes["Text to Morse"]("ß"));
  assert.throws(() => modes["Morse to Text"]("...---..."));
  assert.equal(modes.ROT13(modes.ROT13("Hello, Zebra!")), "Hello, Zebra!");
});

test("HTML entity decoding protects literal markup from parsing", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "DOMParser");
  let html;
  Object.defineProperty(globalThis, "DOMParser", { configurable: true, value: class {
    parseFromString(input, type) { html = input; assert.equal(type, "text/html"); return { body: { textContent: "<b> &" } }; }
  } });
  try {
    assert.equal(modes["HTML Entities Encode"]("<&"), "&#60;&#38;");
    assert.equal(modes["HTML Entities Decode"]("<b> &amp;"), "<b> &");
    assert.equal(html, "<body>&lt;b> &amp;</body>");
  } finally {
    if (original) Object.defineProperty(globalThis, "DOMParser", original);
    else delete globalThis.DOMParser;
  }
});

test("generates and decodes a verifiable HS256 test token", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: webcrypto });
  try {
    const token = await signJwt('{"sub":"qa"}', "test-secret");
    const [header, payload, signature] = token.split(".");
    assert.match(modes["JWT Decoder"](token), /"sub": "qa"/);
    const key = await webcrypto.subtle.importKey("raw", new TextEncoder().encode("test-secret"), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    assert.equal(await webcrypto.subtle.verify("HMAC", key, Buffer.from(signature, "base64url"), new TextEncoder().encode(`${header}.${payload}`)), true);
    await assert.rejects(signJwt("{", "test-secret"), SyntaxError);
    assert.throws(() => modes["JWT Decoder"]("bad.token"));
  } finally {
    if (original) Object.defineProperty(globalThis, "crypto", original);
    else delete globalThis.crypto;
  }
});
