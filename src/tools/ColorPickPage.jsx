import CopyButton from "../CopyButton.jsx";
// IMAGE COLOR PICKER: collect several colors and copy their values.
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import ImagePick from "./ImagePick.jsx";
import { Output, useStored } from "../ui.jsx";
import { icon } from "../icons.jsx";
import Side from "../Side.jsx";

function values(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [a, c, d] = [r, g, b].map((v) => v / 255), max = Math.max(a, c, d), min = Math.min(a, c, d), diff = max - min, l = (max + min) / 2;
  const h = !diff ? 0 : 60 * (max === a ? ((c - d) / diff + 6) % 6 : max === c ? (d - a) / diff + 2 : (a - c) / diff + 4);
  return [["HEX", hex], ["RGB", `rgb(${r}, ${g}, ${b})`], ["HSL", `hsl(${Math.round(h)}, ${Math.round(diff ? (diff / (1 - Math.abs(2 * l - 1))) * 100 : 0)}%, ${Math.round(l * 100)}%)`]];
}

const validColors = (value) => Array.isArray(value) && value.every((hex) => /^#[0-9a-f]{6}$/i.test(hex));

export function ColorPick() {
  const [colors, setColors] = useStored("qa-colors", [], validColors);
  // Track the newest color for its entrance animation and rows waiting to leave.
  const [added, setAdded] = useState("");
  const [removing, setRemoving] = useState([]);
  // Wait for the exit animation before changing the saved color list.
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const pick = (c) => {
    setAdded(c);
    setColors((old) => [c, ...old.filter((x) => x !== c)].slice(0, 20));
  };
  const remove = (items) => {
    clearTimeout(timer.current);
    setRemoving(items);
    timer.current = setTimeout(() => {
      setColors((old) => old.filter((c) => !items.includes(c)));
      setRemoving([]);
    }, 180);
  };
  return (<>
    <ImagePick keep={colors} onPick={pick} />
    <Side><div className="preview">
      <p className="caption">Picked colors ({colors.length})</p>
      {!colors.length && <p>Click the image to add colors.</p>}
      {colors.map((c) => <div className={`swatchrow${c === added ? " color-added" : ""}${removing.includes(c) ? " color-removing" : ""}`} key={c}><i style={{ background: c }} />
        <div className="bar">{values(c).map(([name, v]) => <CopyButton key={name} label={`Copy ${name}`} value={v}>{v}</CopyButton>)}</div>
        <button className="action-danger" aria-label={`Remove ${c}`} onClick={() => remove([c])}><X size={16} /></button></div>)}
      {colors.length > 0 && <><div className="bar"><CopyButton label="Copy all" value={colors.map((c) => values(c).map(([, v]) => v).join("\n")).join("\n\n")} /><button className="action-danger" onClick={() => remove(colors)}>{icon("Clear")}Clear</button></div></>}
    </div></Side>
  </>);
}
