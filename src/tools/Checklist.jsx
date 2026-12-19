// Test checklist with browser persistence, bulk input and pointer/keyboard reordering.
import { useEffect, useRef, useState } from "react";
import { X, GripVertical } from "lucide-react";
import { Field, useStored, downloadText } from "../ui.jsx";
import { icon } from "../icons.jsx";
import CopyButton from "../CopyButton.jsx";

// Removes common list prefixes from pasted lines.
const parseList = (s) => s.split(/\r?\n/).map((l) => l.replace(/^\s*(?:\[[ x]?\]|[-*•‣◦–☐☑]|\d+[.)]|[a-z][.)])\s*/i, "").trim()).filter(Boolean);
const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
const validItems = (value) => Array.isArray(value) && value.every((item) =>
  item && (typeof item.id === "string" || typeof item.id === "number") && typeof item.t === "string" && typeof item.done === "boolean");

export function Checklist() {
  const [items, setItems] = useStored("qa-list", ["Login", "Add to cart", "Checkout", "Payment failure", "No internet"].map((t, id) => ({ id: String(id), t, done: false })), validItems);
  const [text, setText] = useState(""), [bulk, setBulk] = useState(""), [error, setError] = useState("");
  const [drag, setDrag] = useState(null), [leaving, setLeaving] = useState(null);
  const removeTimer = useRef(null);
  useEffect(() => () => clearTimeout(removeTimer.current), []);

  const addMany = (lines) => setItems((old) => [...old, ...lines.map((line) => ({ id: newId(), t: line, done: false }))]);
  const add = () => {
    const lines = parseList(text);
    setError(lines.length ? "" : "Type an item first.");
    if (lines.length) { addMany(lines); setText(""); }
  };
  const edit = (id, patch) => setItems((old) => old.map((item) => String(item.id) === String(id) ? { ...item, ...patch } : item));
  // Keep item IDs as strings so UUIDs and existing numeric IDs compare without coercion.
  const move = (from, to) => setItems((old) => {
    const a = old.findIndex((item) => String(item.id) === String(from)), b = old.findIndex((item) => String(item.id) === String(to));
    if (a < 0 || b < 0 || a === b) return old;
    const next = [...old]; next.splice(b, 0, ...next.splice(a, 1)); return next;
  });
  const remove = (id) => {
    clearTimeout(removeTimer.current);
    setLeaving(id);
    // Wait for the exit animation before removing the item from saved state.
    removeTimer.current = setTimeout(() => {
      setItems((old) => old.filter((item) => String(item.id) !== String(id)));
      setLeaving(null);
    }, 220);
  };
  // elementFromPoint finds the target row even while the drag handle has pointer capture.
  const dragOver = (e) => {
    if (drag === null) return;
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest("li[data-id]");
    if (row) move(drag, row.dataset.id);
  };
  const done = items.filter((item) => item.done).length;
  const checklistText = items.map((item) => `[${item.done ? "x" : " "}] ${item.t}`).join("\n");
  return (<>
    <p>{done} of {items.length} done</p><progress value={done} max={items.length || 1} aria-label="Progress" />
    <ul className="checklist">{items.map((item, index) => (<li key={item.id} data-id={item.id} className={(drag === item.id ? "dragging " : "") + (leaving === item.id ? "leaving " : "") + (item.done ? "done" : "")}>
      <button className="handle" aria-label={`Move ${item.t}. Use arrow keys.`} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(item.id); }} onPointerMove={dragOver} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)} onLostPointerCapture={() => setDrag(null)}
        onKeyDown={(e) => {
          const offset = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
          const target = items[index + offset];
          if (target && target !== item) { e.preventDefault(); move(item.id, target.id); }
        }}><GripVertical size={16} /></button>
      <input type="checkbox" aria-label={`Done: ${item.t}`} checked={item.done} onChange={() => edit(item.id, { done: !item.done })} />
      <input className="edit" aria-label="Item text" value={item.t} onChange={(e) => edit(item.id, { t: e.target.value })} onBlur={() => {
        const trimmed = item.t.trim();
        if (!trimmed) edit(item.id, { t: "Untitled item" });
        else if (trimmed !== item.t) edit(item.id, { t: trimmed });
      }} />
      <button className="action-danger" aria-label={`Remove ${item.t}`} onClick={() => remove(item.id)}><X size={16} /></button>
    </li>))}</ul>
    <Field label="New item" value={text} error={error} onChange={(value) => { setText(value); setError(""); }} onKeyDown={(e) => e.key === "Enter" && add()}
      onPaste={(e) => { const pasted = e.clipboardData.getData("text"); if (pasted.includes("\n")) { e.preventDefault(); addMany(parseList(pasted)); } }} />
    <button onClick={add}>{icon("Add")}Add</button>
    <Field area label="Paste a numbered or bulleted list" value={bulk} onChange={setBulk} />
    <div className="bar">
      <button disabled={!parseList(bulk).length} onClick={() => { addMany(parseList(bulk)); setBulk(""); }}>{icon("Add")}Convert to items</button>
      <CopyButton label="Copy checklist" value={checklistText} disabled={!items.length} />
      <button className="action-download" disabled={!items.length} onClick={() => downloadText("checklist.txt", checklistText)}>{icon("Export")}Export</button>
      <button className="action-danger" disabled={!items.length} onClick={() => setItems([])}>{icon("Clear")}Clear all</button>
    </div>
  </>);
}
