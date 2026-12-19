import CopyButton from "../CopyButton.jsx";
// DATA GENERATOR: copy-ready valid and invalid values for each input type, plus length limits.
import { useState } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { Field } from "../ui.jsx";
import Side from "../Side.jsx";

const rep = (s, n) => s.repeat(Math.ceil(n / s.length)).slice(0, Math.max(0, n));
// Exactly n characters, never ending in a space (apps often trim it).
const chars = (n) => rep("Test data ", n).replace(/ $/, "x");
const words = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => `word${i + 1}`).join(" ");
const day = (offset) => new Date(Date.now() + offset * 864e5).toLocaleDateString("en-CA"); // YYYY-MM-DD
const common = [["Empty", ""], ["Spaces only", "     "]];
const attacks = [["HTML tags", "<b>bold</b>"], ["Script tag", "<script>alert(1)</script>"], ["SQL characters", "' OR '1'='1"]];
const text = { valid: [["Plain text", "Sample text"], ["Accents and apostrophe", "José O'Neil-Peña"]], invalid: [...common, ["Leading and trailing spaces", "  padded  "], ["Emoji", "Hello 😀👨‍👩‍👧"], ["Non-Latin", "中文 العربية"], ["Special characters", "!@#$%^&*()_+{}|:\"<>?"], ...attacks, ["Very long (1000)", chars(1000)]] };

// Every entry is [what it tests, value].
export const TYPES = {
  "Text / Textarea": { ...text, invalid: [...text.invalid, ["Line breaks", "Line 1\nLine 2\n\nLine 4"]] },
  Name: { valid: [["Simple", "Juan Dela Cruz"], ["Hyphen and accent", "Anne-Marie Peña"]], invalid: [...common, ["Numbers", "Juan123"], ["Symbols", "@#$%"], ["Single letter", "J"], ["Emoji", "Juan 😀"], ...attacks] },
  Username: { valid: [["Letters and numbers", "tester01"], ["Underscore", "qa_tester"]], invalid: [...common, ["Space inside", "qa tester"], ["Too short", "a"], ["Special characters", "qa!@#"], ["Emoji", "tester😀"], ["Very long", rep("a", 101)], ...attacks] },
  Email: { valid: [["Standard", "tester@example.com"], ["Plus and subdomain", "qa.user+1@mail.example.com"]], invalid: [...common, ["No @", "testerexample.com"], ["Missing domain", "tester@"], ["Missing name", "@example.com"], ["No dot in domain", "tester@example"], ["Two @", "tester@@example.com"], ["Space inside", "test er@example.com"], ["Dot at start", ".tester@example.com"], ["Dot before @", "tester.@example.com"], ["Double dot in name", "te..ster@example.com"], ["Double dot in domain", "tester@example..com"], ["Domain starts with dot", "tester@.com"], ["Domain ends with dot", "tester@example.com."], ["One-letter ending", "tester@example.c"], ["Comma for dot", "tester@example,com"], ["Hyphen starts domain", "tester@-example.com"], ["Illegal characters", "te()ster@example.com"], ["Name over 64", `${rep("a", 65)}@example.com`], ["Total over 254", `tester@${rep("a", 250)}.com`], ...attacks] },
  "Phone (PH)": { valid: [["Local", "09171234567"], ["International", "+639171234567"]], invalid: [...common, ["Too short", "0917123456"], ["Too long", "091712345678"], ["Letters", "0917ABC4567"], ["Wrong prefix", "12345678901"], ["Symbols", "0917-123-45#7"], ["All zeros", "00000000000"]] },
  "Phone (US)": { valid: [["Digits (fictional)", "2015550123"], ["Formatted", "(201) 555-0123"]], invalid: [...common, ["Too short", "201555012"], ["Too long", "20155501234"], ["Letters", "201555ABCD"], ["Area code starts 0", "0155550123"], ["Area code starts 1", "1155550123"], ["All zeros", "0000000000"]] },
  Number: { valid: [["Whole", "10"], ["Decimal", "10.50"]], invalid: [...common, ["Negative", "-1"], ["Zero", "0"], ["Letters", "abc"], ["Mixed", "12a"], ["Two decimals points", "1.2.3"], ["Comma", "1,000"], ["Exponent", "1e5"], ["Too precise", "10.999"], ["Huge", "99999999999999999999"]] },
  "Decimal / Float": { valid: [["Positive decimal", "10.50"], ["Negative decimal", "-3.75"], ["Zero", "0.0"], ["Small fraction", "0.001"], ["Whole value", "10"], ["Scientific notation", "1.25e3"]], invalid: [...common, ["Letters", "abc"], ["Mixed", "12.5a"], ["Multiple decimal points", "1.2.3"], ["Multiple signs", "--1.5"], ["Incomplete exponent", "1.2e"], ["Comma as decimal separator", "10,50"], ["Not a number", "NaN"], ["Infinity", "Infinity"], ["Extreme magnitude", "1e309"]] },
  Date: { valid: [["Today", day(0)], ["Leap day", "2028-02-29"]], invalid: [...common, ["Month 13", "2026-13-01"], ["Day 32", "2026-01-32"], ["Not a leap year", "2027-02-29"], ["Wrong order", "31-12-2026"], ["Letters", "tomorrow"], ["Far past", "1800-01-01"], ["Yesterday", day(-1)], ["Far future", "9999-12-31"]] },
  URL: { valid: [["HTTPS", "https://example.com"], ["Path and query", "https://example.com/item?id=1"]], invalid: [...common, ["No scheme", "example.com"], ["Missing domain", "https://"], ["One slash", "https:/example.com"], ["Space", "https://exa mple.com"], ["No ending", "https://example"], ["Script link", "javascript:alert(1)"]] },
  "ZIP (US)": { valid: [["5 digits", "10001"], ["ZIP+4", "10001-1234"]], invalid: [...common, ["4 digits", "1000"], ["6 digits", "100011"], ["Letters", "1000A"], ["Missing +4 digits", "10001-"], ["Symbols", "10@01"]] },
  Search: { valid: [["Keyword", "shoes"], ["Two words", "running shoes"]], invalid: [...common, ["No results", "zzzzqqqq"], ["Special characters", "%_*?"], ["Very long", chars(300)], ...attacks] },
};

// Builds valid and invalid passwords from the rules entered by the tester.
function passwords({ min, max, upper, lower, digit, special }) {
  const make = (len, skip) => {
    const parts = [["upper", "A", upper], ["lower", "b", lower], ["digit", "7", digit], ["special", "!", special]];
    const must = parts.filter(([k]) => k !== skip).map(([, c, n]) => c.repeat(n)).join("");
    const filler = parts.find(([k, , n]) => k !== skip && (n > 0 || k === "lower"))?.[1] ?? "x";
    return (must + filler.repeat(Math.max(0, len - must.length))).slice(0, Math.max(0, len));
  };
  const missing = [["upper", "No uppercase", upper], ["lower", "No lowercase", lower], ["digit", "No number", digit], ["special", "No special character", special]].filter(([, , n]) => n > 0);
  return {
    valid: [[`Minimum length (${min})`, make(min)], [`Maximum length (${max})`, make(max)]],
    invalid: [...common, [`One below minimum (${min - 1})`, make(min - 1)], [`One above maximum (${max + 1})`, make(max + 1)], ...missing.map(([k, label]) => [label, make(min, k)]), ["Space inside", make(min - 1) + " "], ["Leading space", " " + make(min - 1)], ["Emoji", make(min - 1) + "😀"]],
  };
}

export function DataGen() {
  const [type, setType] = useState("Email");
  const [rule, setRule] = useState({ min: "8", max: "20", upper: "1", lower: "1", digit: "0", special: "1" });
  const [charMax, setCharMax] = useState(""), [wordMax, setWordMax] = useState(""), [sample, setSample] = useState("");
  const r = Object.fromEntries(Object.entries(rule).map(([k, v]) => [k, Number(v)]));
  const ruleError = Object.values(r).some((n) => !Number.isInteger(n) || n < 0) || r.min < 1 || r.max < r.min || r.max > 1000 ? "Use whole numbers, minimum 1 and maximum up to 1000."
    : r.upper + r.lower + r.digit + r.special > r.min ? "Required characters cannot exceed the minimum length." : "";
  const set = type === "Password" ? (ruleError ? { valid: [], invalid: [] } : passwords(r)) : TYPES[type];
  // Character and word limits apply only to free-text fields, not structured values.
  const textBased = type === "Text / Textarea" || type === "Search" || type === "Name" || type === "Username";
  // Whole-number limits keep generated lengths exact and avoid fractional slice offsets.
  const limit = (v) => {
    const n = Number(v);
    return v !== "" && Number.isInteger(n) && n >= 1 && n <= 10000 ? [n - 1, n, n + 1] : [];
  };
  const groups = [["Valid", set.valid, "valid", CircleCheck], ["Invalid and edge cases", set.invalid, "invalid", CircleAlert],
    ...(textBased ? [["Character limit", limit(charMax).map((n) => [`${n} characters`, chars(n)])], ["Word limit", limit(wordMax).map((n) => [`${n} words`, words(n)])]] : [])];
  const badLimit = (v) => (v === "" || limit(v).length ? "" : "Enter 1 to 10000.");
  const count = (s) => `${[...s].length} characters · ${s.trim() ? s.trim().split(/\s+/).length : 0} words`;
  return (<>
    <Field label="Input type" value={type} onChange={(v) => { setType(v); }} options={[...Object.keys(TYPES), "Password"].sort()} />
    {type === "Password" && <><div className="two">{[["min", "Minimum length"], ["max", "Maximum length"], ["upper", "Uppercase required"], ["lower", "Lowercase required"], ["digit", "Numbers required"], ["special", "Special required"]].map(([k, label]) => <Field key={k} label={label} type="number" min="0" value={rule[k]} onChange={(v) => setRule({ ...rule, [k]: v })} />)}</div>{ruleError && <p role="alert" className="error">{ruleError}</p>}</>}
    {textBased && <div className="two"><Field label="Character limit to test" type="number" placeholder="e.g. 250" value={charMax} onChange={setCharMax} error={badLimit(charMax)} />
      <Field label="Word limit to test" type="number" placeholder="e.g. 50" value={wordMax} onChange={setWordMax} error={badLimit(wordMax)} /></div>}
    {textBased && <><Field area label="Count characters and words" placeholder="Paste text here to count it" value={sample} onChange={setSample} />
      <p><span className="badge">{count(sample)}</span></p></>}
    <Side><div className="preview">
      <p className="generator-note"><Info size={18} aria-hidden="true" /><span>Validity depends on your app’s rules. Check each test case against them.</span></p>
      {groups.filter(([, list]) => list.length).map(([title, list, status, Icon]) => <section key={title}><h3 className={status ? `generator-heading ${status}` : undefined}>{Icon && <Icon size={18} aria-hidden="true" />}<span>{title}</span>{" "}<span className={status ? "generator-count" : undefined}>({list.length})</span></h3>
        {list.map(([label, value]) => { const id = title + label; return (<div className="datarow" key={type + id}>
          <div><strong>{label}</strong><code>{value === "" ? "(empty)" : value.length > 90 ? value.slice(0, 90) + "…" : value}</code><small>{count(value)}</small></div>
          <CopyButton value={value} /></div>); })}
      </section>)}
    </div></Side>
  </>);
}
