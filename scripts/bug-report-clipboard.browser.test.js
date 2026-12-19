// Run in a browser on the Vite server: import("/scripts/bug-report-clipboard.browser.test.js").then(m => m.runTests())
import { clipboardFieldHtml } from "../src/bugReportClipboard.js";

const check = (condition, message) => { if (!condition) throw new Error(message); };
const parse = (html) => new DOMParser().parseFromString(clipboardFieldHtml(html), "text/html").body;

export function runTests() {
  const formatted = parse('<font color="#e2445c" style="background-color: rgb(255, 243, 163)"><strike>Example</strike></font>');
  const span = formatted.querySelector("p > span");
  check(span?.style.color === "rgb(226, 68, 92)", "Text color was not preserved.");
  check(span.style.backgroundColor === "rgb(255, 243, 163)", "Highlight was not preserved.");
  check(span.querySelector("del")?.style.textDecoration === "line-through", "Strikethrough was not preserved.");
  check(!formatted.querySelector("font, strike"), "Legacy formatting tags were not normalized.");

  const lines = parse('First<div>Second</div><div><b><br></b></div><div>Fourth</div>');
  check([...lines.children].map((p) => p.textContent).join("|") === "First|Second||Fourth", "Line breaks were not preserved.");
  check(lines.children.length === 4 && lines.children[2].innerHTML === "<br>", "Blank line was not preserved.");
  check([...lines.children].every((p) => p.tagName === "P" && p.style.margin === "0px"), "Paragraph spacing was not normalized.");

  const other = parse('<h4>Heading</h4><ul><li><a href="https://example.com">Link</a></li></ul><div style="text-align: right">Aligned</div>');
  check(other.children[0].tagName === "H4" && other.querySelector('ul > li > a[href="https://example.com"]'), "Heading, list, or link was changed.");
  check(other.lastElementChild.style.textAlign === "right", "Alignment was not preserved.");
  return "Bug report clipboard browser tests passed.";
}
