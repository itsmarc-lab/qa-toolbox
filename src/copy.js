// Copy to clipboard. The older method runs first: it is instant, stays inside the tap,
// and works on http addresses and in-app browsers. The modern API is the backup.
export async function copyText(text, html) {
  const box = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
  box.style.cssText = "position:fixed;top:0;opacity:0";
  const before = document.activeElement;
  (document.querySelector("dialog[open]") ?? document.body).appendChild(box);
  let filled = false;
  const set = (e) => { e.preventDefault(); e.clipboardData.setData("text/plain", text); if (html) e.clipboardData.setData("text/html", html); filled = true; };
  document.addEventListener("copy", set);
  box.focus(); box.select(); box.setSelectionRange(0, text.length); // last part is for iPhone
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* use the backup */ }
  document.removeEventListener("copy", set); box.remove(); before?.focus?.({ preventScroll: true });
  if (ok && filled) return;
  if (!navigator.clipboard) throw Error("Copy failed");
  if (html) {
    if (typeof navigator.clipboard.write !== "function" || typeof ClipboardItem === "undefined") throw Error("Rich-text copying is unavailable in this browser.");
    return navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
  }
  return navigator.clipboard.writeText(text);
}
