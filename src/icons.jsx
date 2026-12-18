// One icon per button label, so every button gets a matching icon on its left.
import * as L from "lucide-react";
const MAP = {
  "Copy summary": L.Copy, "Pick from screen": L.Pipette, "Copy all": L.Copy, "Convert to items": L.ListPlus, "Copy result": L.Copy, Generate: L.Sparkles, "Generate palette": L.Palette, Download: L.Download, "Download PNG": L.Download, "Download SVG": L.Download, "Download .md": L.Download,
  Export: L.Download, "Export .json": L.Download, "Export .patch": L.Download, Copy: L.Copy, Copied: L.Check, "Copy failed": L.CircleAlert, "Copy report": L.Copy, "Copy ISO 8601": L.Copy,
  Clear: L.Trash2, Add: L.Plus, "Add link": L.Link2, Format: L.AlignLeft, Minify: L.Minimize2, "Sort keys": L.ArrowDownAZ, "Sort lines": L.ArrowDownAZ, Escape: L.Quote, Unescape: L.TextQuote,
  Sample: L.FileText, Swap: L.ArrowLeftRight, "Swap colors": L.ArrowLeftRight, "Swap / Reverse": L.ArrowLeftRight, Random: L.Shuffle, "Find difference": L.Search,
  "To lowercase": L.CaseLower, "Trim whitespace": L.Scissors, Split: L.Columns2, Unified: L.Rows2, Word: L.WholeWord, Character: L.CaseSensitive,
  "Ignore whitespace": L.Space, "Ignore case": L.CaseSensitive, "Hide unchanged": L.EyeOff, Contrast: L.Contrast, Convert: L.Repeat, Harmonies: L.Blend, "Tints & Shades": L.Layers, Palette: L.Palette,
  "Use current time": L.Clock, "Live": L.Radio, Light: L.Sun, Dark: L.Moon, "High contrast": L.Contrast, "Readable font & spacing": L.Type, "Underline all links": L.Underline, "Reduce motion": L.Wind, "Reset to defaults": L.RotateCcw,
};
export function icon(label) {
  const Icon = MAP[label] ?? (/^[-+]/.test(label) ? L.Clock : /^\d/.test(label) ? L.Ruler : L.Type);
  return <Icon size={16} aria-hidden="true" />;
}
