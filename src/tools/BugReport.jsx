import CopyButton from "../CopyButton.jsx";
import { icon } from "../icons.jsx";
// BUG REPORT: structured fields with simple text formatting. The draft is auto-saved.
import Side from "../Side.jsx";
import { useEffect, useRef, useState } from "react";
import { Bold, Italic, Underline, Strikethrough, List, ListOrdered, AlignLeft, AlignCenter, AlignRight, Link2, RemoveFormatting, Baseline, Highlighter } from "lucide-react";
import { Field, useStored, downloadText } from "../ui.jsx";
import { copyText } from "../copy.js";
import { clipboardFieldHtml } from "../bugReportClipboard.js";

const OS = ["Android", "iOS", "iPadOS", "Windows", "macOS", "Linux", "ChromeOS", "HarmonyOS", "watchOS", "Wear OS", "tvOS", "Android TV", "Not Applicable"];
const EMPTY = { title: "", desc: "", severity: "Medium", env: "Staging", os: "Android", osver: "Not Applicable", build: "Not Applicable", steps: "", expected: "", actual: "" };
const validDraft = (value) => value && typeof value === "object"
  && Object.keys(EMPTY).every((key) => !(key in value) || typeof value[key] === "string")
  && (!("severity" in value) || ["Low", "Medium", "High", "Critical"].includes(value.severity))
  && (!("env" in value) || ["Production", "Staging", "Not Applicable"].includes(value.env))
  && (!("os" in value) || OS.includes(value.os));
const RICH = [["desc", "Description"], ["steps", "Steps to reproduce"], ["expected", "Expected result"], ["actual", "Actual result"]];
// Toolbar groups: [browser command, icon, name]. Groups are split by divider lines.
const GROUPS = [
  [["bold", Bold, "Bold"], ["italic", Italic, "Italic"], ["underline", Underline, "Underline"], ["strikeThrough", Strikethrough, "Strikethrough"]],
  [["insertUnorderedList", List, "Bulleted list"], ["insertOrderedList", ListOrdered, "Numbered list"]],
  [["justifyLeft", AlignLeft, "Align left"], ["justifyCenter", AlignCenter, "Align center"], ["justifyRight", AlignRight, "Align right"]],
  [["createLink", Link2, "Add link"], ["removeFormat", RemoveFormatting, "Clear formatting"]],
];

const COLORS = {
  foreColor: [["Default", "#010203"], ["Red", "#e2445c"], ["Orange", "#fd7e14"], ["Yellow", "#d4a300"], ["Green", "#00a25b"], ["Teal", "#0d9488"], ["Blue", "#0073ea"], ["Purple", "#8b5cf6"], ["Pink", "#e83e8c"], ["Gray", "#808080"]],
  hiliteColor: [["None", "transparent"], ["Yellow", "#fff3a3"], ["Green", "#c6f6d5"], ["Blue", "#cfe8ff"], ["Pink", "#ffd6e7"], ["Orange", "#ffe0bd"], ["Purple", "#e9d8fd"]],
};
const validHttpUrl = (value) => {
  try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:"; } catch { return false; }
};

// Editable box with a toolbar in the style of monday.com. execCommand is old but widely supported.
function RichText({ label, html, onChange }) {
  const ref = useRef(null), range = useRef(null);
  const [link, setLink] = useState(null); // null = link row hidden
  const [active, setActive] = useState({}), [colorMenu, setColorMenu] = useState(""), [formatError, setFormatError] = useState("");
  // Reads which formats apply at the cursor, so their buttons can be highlighted.
  const sync = () => {
    const selection = getSelection();
    if (!selection?.rangeCount || !ref.current?.contains(selection.anchorNode) || !ref.current.contains(selection.focusNode)) return;
    range.current = selection.getRangeAt(0).cloneRange();
    const next = Object.fromEntries(GROUPS.flat().map(([cmd]) => [cmd, !["createLink", "removeFormat"].includes(cmd) && document.queryCommandState(cmd)]));
    next.createLink = !!getSelection().anchorNode.parentElement?.closest("a");
    next.block = String(document.queryCommandValue("formatBlock")).toLowerCase();
    next.foreColor = document.queryCommandValue("foreColor"); next.hiliteColor = document.queryCommandValue("hiliteColor");
    setActive(next);
  };
  useEffect(() => { document.addEventListener("selectionchange", sync); return () => document.removeEventListener("selectionchange", sync); }, []);
  // Only overwrite the box when the value differs, so the cursor does not jump.
  useEffect(() => { if (ref.current.innerHTML !== html) { ref.current.innerHTML = html; range.current = null; } }, [html]);
  const format = (cmd, value) => {
    const savedRange = range.current;
    ref.current.focus();
    const selection = getSelection();
    if (savedRange && selection && ref.current.contains(savedRange.startContainer) && ref.current.contains(savedRange.endContainer)) {
      selection.removeAllRanges(); selection.addRange(savedRange);
    }
    const selected = selection?.rangeCount && selection.getRangeAt(0);
    if (selected && cmd === "formatBlock" && [...ref.current.querySelectorAll("li")].some((item) => selected.intersectsNode(item))) {
      setFormatError("Turn off the list before changing its text style."); return false;
    }
    if (selected && ["insertOrderedList", "insertUnorderedList"].includes(cmd)
      && !document.queryCommandState(cmd) && [...ref.current.querySelectorAll("h3, h4")].some((heading) => selected.intersectsNode(heading))) {
      setFormatError("Choose Normal text before adding a list."); return false;
    }
    let applied;
    try { applied = document.execCommand(cmd, false, value); }
    catch { setFormatError("Could not apply formatting in this browser."); return false; }
    if (!applied) { setFormatError("Could not apply formatting. Select text or place the cursor in the editor and try again."); return false; }
    setFormatError("");
    // "Default" text color: apply a marker color, then strip it, so the report follows the theme.
    if (value === "#010203") ref.current.querySelectorAll('[color="#010203"], [style*="rgb(1, 2, 3)"]').forEach((el) => { el.removeAttribute("color"); el.style.color = ""; });
    onChange(ref.current.innerHTML); sync();
    return true;
  };
  // The link box takes focus, so remember the selected text first.
  const askLink = () => {
    if (!range.current || range.current.collapsed) { setFormatError("Select text before adding a link."); return; }
    setFormatError(""); setLink("https://");
  };
  const addLink = () => {
    if (!validHttpUrl(link)) { setFormatError("Enter a valid HTTP or HTTPS link."); return; }
    if (format("createLink", link)) setLink(null);
  };
  const keep = (e) => { sync(); e.preventDefault(); }; // stops toolbar clicks from clearing the selection
  return (<div className="field"><span>{label}</span>
    <div className="editor">
      <div className="toolbar" role="toolbar" aria-label={`${label} formatting`}>
        <select aria-label="Text style" value={["div", "h3", "h4"].includes(active.block) ? active.block : ""} onMouseDown={sync} onChange={(e) => format("formatBlock", e.target.value)}>
          <option value="" disabled>Style</option><option value="div">Normal text</option><option value="h3">Heading</option><option value="h4">Subheading</option>
        </select>
        {GROUPS.map((group, i) => <span key={i} className="group">{group.map(([cmd, Icon, name]) =>
          <button key={cmd} type="button" aria-label={name} title={name} aria-pressed={!!active[cmd]} onMouseDown={keep} onClick={() => (cmd === "createLink" ? (active.createLink ? format("unlink") : askLink()) : cmd.startsWith("justify") && active[cmd] ? format("justifyLeft") : format(cmd))}><Icon size={16} /></button>)}</span>)}
        {[["foreColor", Baseline, "Text color"], ["hiliteColor", Highlighter, "Highlight"]].map(([cmd, Icon, name]) =>
          <button key={cmd} type="button" aria-label={name} title={name} aria-expanded={colorMenu === cmd} onMouseDown={keep} onClick={() => setColorMenu(colorMenu === cmd ? "" : cmd)}><Icon size={16} /></button>)}
      </div>
      {colorMenu && <div className="bar palette">{COLORS[colorMenu].map(([name, color]) => <button key={name} type="button" aria-label={`${colorMenu === "foreColor" ? "Text" : "Highlight"}: ${name}`} title={name} style={{ background: color.startsWith("#0102") || color === "transparent" ? "transparent" : color }}
        onMouseDown={keep} onClick={() => { format(colorMenu, color); setColorMenu(""); }}>{(color === "#010203" || color === "transparent") && "✕"}</button>)}</div>}
      {link !== null && <div className="bar"><input aria-label="Link address" value={link} autoFocus onChange={(e) => setLink(e.target.value)} /><button type="button" onClick={addLink}>{icon("Add link")}Add link</button></div>}
      {formatError && <p className="error" role="alert">{formatError}</p>}
      <div ref={ref} className="rich" contentEditable role="textbox" aria-multiline="true" aria-label={label}
        onBlur={sync}
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        // Paste as plain text so outside styles and scripts never get in.
        onPaste={(e) => { e.preventDefault(); try { if (!document.execCommand("insertText", false, e.clipboardData.getData("text/plain"))) setFormatError("Could not paste text in this browser."); } catch { setFormatError("Could not paste text in this browser."); } }} />
    </div>
  </div>);
}

// Turns the editor's HTML into Markdown for plain-text tools.
function toMarkdown(node) {
  if (node.nodeType === 3) return node.textContent;
  const inner = [...node.childNodes].map(toMarkdown).join("");
  const tag = node.nodeName;
  if (tag === "B" || tag === "STRONG") return inner.trim() ? `**${inner}**` : inner;
  if (tag === "I" || tag === "EM") return inner.trim() ? `*${inner}*` : inner;
  if (tag === "STRIKE" || tag === "S" || tag === "DEL") return inner.trim() ? `~~${inner}~~` : inner;
  if (tag === "A") return `[${inner}](${node.getAttribute("href")})`;
  if (/^H[34]$/.test(tag)) return `\n${tag === "H3" ? "###" : "####"} ${inner}\n`;
  if (tag === "BR") return "\n";
  if (tag === "LI") return `${node.parentNode.nodeName === "OL" ? [...node.parentNode.children].indexOf(node) + 1 + "." : "-"} ${inner.replace(/^\n+/, "")}\n`;
  return tag === "DIV" || tag === "P" ? `\n${inner}` : inner;
}
const md = (html) => toMarkdown(new DOMParser().parseFromString(html, "text/html").body).replace(/\n{3,}/g, "\n\n").trim();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Keeps only simple formatting tags, so dropped-in HTML cannot run scripts in the preview.
const ALLOWED = "B STRONG I EM U S STRIKE DEL UL OL LI DIV P BR H3 H4 A SPAN FONT".split(" ");
function clean(html) {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  body.querySelectorAll("*").forEach((el) => {
    if (!ALLOWED.includes(el.tagName)) return el.replaceWith(el.textContent);
    for (const { name, value } of [...el.attributes])
      if (!(name === "style" && !/url/i.test(value)) && name !== "color" && !(name === "href" && /^https?:/i.test(value))) el.removeAttribute(name);
  });
  return body.innerHTML;
}

export function BugReport() {
  const [saved, setD] = useStored("qa-bug-v2", EMPTY, validDraft);
  const [copyError, setCopyError] = useState("");
  const d = { ...EMPTY, ...saved };
  const set = (key) => (value) => setD((old) => ({ ...EMPTY, ...old, [key]: value }));
  const meta = [["Severity", d.severity], ["Environment", d.env], ["OS", d.os], ["OS Version", d.osver || "Not Applicable"], ["Build", d.build || "Not Applicable"]];
  const text = () => [`# ${d.title || "Untitled bug"}`, meta.map(([k, v]) => `${k}: ${v}`).join("\n"), ...RICH.map(([k, l]) => `## ${l}\n${md(d[k])}`)].join("\n\n");
  const html = (forClipboard = false) => `<h2>${esc(d.title || "Untitled bug")}</h2><p>${meta.map(([k, v]) => `<b>${k}:</b> ${esc(v)}`).join("<br>")}</p>` + RICH.map(([k, l]) => {
    const content = clean(d[k]);
    return `<h3>${l}</h3>${forClipboard ? clipboardFieldHtml(content) : content}`;
  }).join("");
  const copyReport = async () => {
    setCopyError("");
    try { await copyText(text(), html(true)); }
    catch (error) {
      setCopyError("Could not copy the report with formatting. Try a supported browser on HTTPS or localhost.");
      throw error;
    }
  };
  return (<>
    <Field label="Title" value={d.title} onChange={set("title")} error={d.title.trim() ? "" : "Title is required."} />
    <RichText label="Description" html={d.desc} onChange={set("desc")} />
    <div className="two">
      <Field label="Severity" value={d.severity} onChange={set("severity")} options={["Low", "Medium", "High", "Critical"]} />
      <Field label="Environment" value={d.env} onChange={set("env")} options={["Production", "Staging", "Not Applicable"]} />
      <Field label="OS" value={d.os} onChange={set("os")} options={OS} />
      <Field label="OS Version" value={d.osver} onChange={set("osver")} />
      <Field label="Build" value={d.build} onChange={set("build")} />
    </div>
    {RICH.slice(1).map(([k, l]) => <RichText key={k} label={l} html={d[k]} onChange={set(k)} />)}
    <Side><div><p className="caption">Preview</p>
    <article className="preview report" aria-label="Report preview" dangerouslySetInnerHTML={{ __html: html() }} /></div></Side>
    <div className="bar"><CopyButton label="Copy report" action={copyReport} /><button className="action-download" onClick={() => downloadText("bug-report.md", text())}>{icon("Download .md")}Download .md</button><button className="action-danger" onClick={() => { setD(EMPTY); setCopyError(""); }}>{icon("Clear")}Clear</button></div>
    {copyError && <p role="alert" className="error">{copyError}</p>}
  </>);
}
