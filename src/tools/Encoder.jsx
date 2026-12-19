import { icon } from "../icons.jsx";
// ENCODER / DECODER: Base64 and related formats. Base64 is encoding, NOT encryption.
import { useEffect, useState } from "react";
import { Field, Output, downloadText } from "../ui.jsx";
import CopyButton from "../CopyButton.jsx";

const bytes = (s) => [...new TextEncoder().encode(s)];
const text = (b) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(b));
// Chunked conversion avoids argument-count limits for large Base64 inputs.
const b64 = (b) => {
  let binary = "";
  for (let i = 0; i < b.length; i += 8192) binary += String.fromCharCode(...b.slice(i, i + 8192));
  return btoa(binary);
};
const unb64 = (s) => Array.from(atob(s.trim().replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64url = (b) => b64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// Base32 uses a 32-character alphabet and padded groups of eight characters.
const A32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const enc32 = (s) => {
  const result = [];
  let buffer = 0, bits = 0;
  // Keep only the unconsumed bits instead of constructing a large binary string.
  for (const byte of new TextEncoder().encode(s)) {
    buffer = (buffer << 8) | byte; bits += 8;
    while (bits >= 5) { bits -= 5; result.push(A32[(buffer >>> bits) & 31]); }
    buffer &= (1 << bits) - 1;
  }
  if (bits) result.push(A32[(buffer << (5 - bits)) & 31]);
  const encoded = result.join("");
  return encoded.padEnd(Math.ceil(encoded.length / 8) * 8, "=");
};
const dec32 = (s) => {
  const clean = s.toUpperCase().replace(/\s/g, "");
  if (!/^([A-Z2-7]+={0,6})?$/.test(clean)) throw Error("Invalid Base32");
  const unpadded = clean.replace(/=+$/, ""), padding = clean.length - unpadded.length;
  const validLengths = [0, 2, 4, 5, 7];
  if (!validLengths.includes(unpadded.length % 8)) throw Error("Invalid Base32 length");
  if (padding && padding !== { 2: 6, 4: 4, 5: 3, 7: 1 }[unpadded.length % 8]) throw Error("Invalid Base32 padding");
  const output = new Uint8Array(Math.floor(unpadded.length * 5 / 8));
  let buffer = 0, bits = 0, index = 0;
  for (const c of unpadded) {
    buffer = (buffer << 5) | A32.indexOf(c); bits += 5;
    if (bits >= 8) { bits -= 8; output[index++] = (buffer >>> bits) & 255; }
    buffer &= (1 << bits) - 1;
  }
  if (buffer) throw Error("Invalid Base32 trailing bits");
  return text(output);
};
// Hex, binary and octal share one method: each byte written in a number base.
const toBase = (base, width) => (s) => bytes(s).map((n) => n.toString(base).padStart(width, "0")).join(" ");
const fromBase = (base, width) => (s) => {
  const clean = s.trim().replace(/\s/g, "");
  if (!clean) throw Error("Enter encoded bytes.");
  const pattern = base === 16 ? /^[0-9a-f]+$/i : base === 8 ? /^[0-7]+$/ : /^[01]+$/;
  if (!pattern.test(clean) || clean.length % width) throw Error(`Invalid base-${base} input.`);
  return text(clean.match(new RegExp(`.{${width}}`, "g")).map((g) => {
    const n = parseInt(g, base);
    if (n > 255) throw Error("Byte value exceeds 255.");
    return n;
  }));
};
const MORSE = Object.fromEntries("A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----.".split(" ").map((p) => [p[0], p.slice(1)]));
export const MODES = {
  "Base64 Encode": (s) => b64(bytes(s)), "Base64 Decode": (s) => text(unb64(s)),
  "Base32 Encode": enc32, "Base32 Decode": dec32,
  "URL Encode": encodeURIComponent, "URL Decode": decodeURIComponent,
  "HTML Entities Encode": (s) => s.replace(/[&<>"']/g, (c) => `&#${c.codePointAt(0)};`),
  "HTML Entities Decode": (s) => {
    // DOMParser parses entities safely without executing scripts or markup.
    const parser = new DOMParser(), doc = parser.parseFromString(`<body>${s.replace(/</g, "&lt;")}</body>`, "text/html");
    return doc.body.textContent;
  },
  "Text to Hex": toBase(16, 2), "Hex to Text": fromBase(16, 2),
  "Text to Binary": toBase(2, 8), "Binary to Text": fromBase(2, 8),
  "Text to Octal": toBase(8, 3), "Octal to Text": fromBase(8, 3),
  "Text to ASCII Codes": toBase(10, 1), "ASCII Codes to Text": (s) => {
    const tokens = s.trim().split(/[\s,]+/).filter(Boolean);
    if (!tokens.length || tokens.some((value) => !/^\d+$/.test(value) || Number(value) > 255)) throw Error("Enter integers from 0 to 255.");
    const values = tokens.map(Number);
    return text(values);
  },
  // Use code points so emoji are represented as one Unicode escape instead of surrogate pairs.
  "Unicode Escape": (s) => [...s].map((c) => c.codePointAt(0) <= 0xffff ? `\\u${c.codePointAt(0).toString(16).padStart(4, "0")}` : `\\u{${c.codePointAt(0).toString(16)}}`).join(""),
  "Unicode Unescape": (s) => s.replace(/\\u(?:\{([0-9a-f]{1,6})\}|([0-9a-f]{4}))|\\u/gi, (_, brace, fixed) => {
    if (!brace && !fixed) throw Error("Invalid Unicode escape.");
    const point = parseInt(brace ?? fixed, 16);
    if (point > 0x10ffff) throw Error("Unicode code point is too large.");
    return String.fromCodePoint(point);
  }),
  ROT13: (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode(((c.charCodeAt(0) & 31) + 12) % 26 + (c <= "Z" ? 65 : 97))),
  // Reject unsupported characters and Morse sequences instead of silently replacing them with "?".
  "Text to Morse": (s) => [...s].map((c) => {
    if (c === " ") return "/";
    const value = MORSE[c.toUpperCase()];
    if (!value) throw Error(`No Morse value for "${c}".`);
    return value;
  }).join(" "),
  "Morse to Text": (s) => s.trim().split(/\s+/).map((m) => {
    if (m === "/") return " ";
    const char = Object.keys(MORSE).find((k) => MORSE[k] === m);
    if (!char) throw Error(`Invalid Morse sequence "${m}".`);
    return char;
  }).join(""),
  "JWT Decoder": (s) => {
    const parts = s.trim().split(".");
    if (parts.length !== 3) throw Error("A JWT needs header.payload.signature.");
    return parts.slice(0, 2).map((p) => JSON.stringify(JSON.parse(text(unb64(p))), null, 2)).join("\n");
  },
  "JWT Generator (HS256)": null, // handled below because signing is asynchronous
  "ASCII Table": () => Array.from({ length: 95 }, (_, i) => `${i + 32}\t${(i + 32).toString(16)}\t${String.fromCharCode(i + 32)}`).join("\n"),
};
export async function signJwt(payload, secret) {
  // Sign only test payloads with Web Crypto; the secret never leaves this browser.
  const head = [{ alg: "HS256", typ: "JWT" }, JSON.parse(payload)].map((o) => b64url(bytes(JSON.stringify(o)))).join(".");
  const key = await crypto.subtle.importKey("raw", new Uint8Array(bytes(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return `${head}.${b64url([...new Uint8Array(await crypto.subtle.sign("HMAC", key, new Uint8Array(bytes(head))))])}`;
}

export function convertInput(mode, input) {
  if (!input && mode !== "ASCII Table") return { out: "", error: "" };
  try { return { out: MODES[mode](input), error: "" }; }
  catch (e) {
    const error = "Invalid input: " + e.message;
    return { out: error, error };
  }
}

export function Encoder() {
  const [mode, setMode] = useState("Base64 Encode"), [input, setInput] = useState(""), [secret, setSecret] = useState("test-secret"), [jwt, setJwt] = useState({ out: "", error: "" });
  const signing = mode === "JWT Generator (HS256)";
  useEffect(() => {
    let live = true;
    setJwt({ out: "", error: "" });
    if (signing && input && secret) signJwt(input, secret).then(
      (t) => live && setJwt({ out: t, error: "" }),
      (e) => { if (live) { const error = "Invalid input: " + e.message; setJwt({ out: error, error }); } },
    );
    return () => { live = false; };
  }, [signing, input, secret]);
  const { out, error } = signing ? jwt : convertInput(mode, input);
  const secretError = signing && input && !secret ? "Enter a secret." : "";
  const byteCount = new TextEncoder().encode(out).length;
  const characterCount = [...out].length;
  return (<>
    <Field label="Mode" value={mode} onChange={setMode} options={Object.keys(MODES)} />
    <Field area label={signing ? "Payload (JSON)" : "Input"} value={input} onChange={setInput} error={error} />
    {signing && <Field label="Secret (test values only)" value={secret} onChange={setSecret} error={secretError} />}
    <div className="bar"><button disabled={!out || !!error} onClick={() => setInput(out)}>{icon("Swap / Reverse")}Swap / Reverse</button><button className="action-danger" onClick={() => setInput("")}>{icon("Clear")}Clear</button></div>
    <p><small>{characterCount} characters · {byteCount} UTF-8 bytes</small></p>
    <div className="bar"><CopyButton label="Copy result" value={out} disabled={!out || !!error} /><button className="action-download" disabled={!out || !!error} onClick={() => downloadText("encoded-output.txt", out)}>{icon("Download")}Download</button></div>
    <Output text={out} />
    {mode === "JWT Decoder" && <p>The signature is not verified. This tool only decodes the header and payload.</p>}
    {signing && <p>HS256 generation is for test values only. Never enter real secrets or production tokens.</p>}
  </>);
}
