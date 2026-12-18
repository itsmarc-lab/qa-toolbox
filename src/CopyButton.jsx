// Every copy action uses this button, so they all animate to "Copied" the same way.
import { useRef, useState } from "react";
import { Check, Copy, CircleAlert } from "lucide-react";
import { copyText } from "./copy.js";
import { Button } from "@/components/ui/button";

// value: text, or a function returning text. action: custom copy (for images).
export default function CopyButton({ value, html, action, label = "Copy", children, className = "", disabled }) {
  const [state, setState] = useState(""), timer = useRef();
  const run = async () => {
    clearTimeout(timer.current);
    try {
      if (action) await action();
      else await copyText(typeof value === "function" ? value() : value, html?.());
      setState("done");
    } catch { setState("failed"); }
    timer.current = setTimeout(() => setState(""), 1600);
  };
  const Icon = state === "done" ? Check : state ? CircleAlert : Copy;
  return (<Button type="button" variant="outline" size="sm" className={`copy ${state} ${className}`} disabled={disabled} onClick={run} aria-label={state ? undefined : label}>
    <span className="pulse" key={state}><Icon size={16} aria-hidden="true" /></span>
    <span aria-live="polite">{state === "done" ? "Copied" : state ? "Copy failed" : children ?? label}</span></Button>);
}
