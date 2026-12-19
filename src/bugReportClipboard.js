// Normalize sanitized editor HTML for rich-text paste targets.
export function clipboardFieldHtml(html) {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  for (const element of body.querySelectorAll("font, strike, s")) {
    const replacement = body.ownerDocument.createElement(element.tagName === "FONT" ? "span" : "del");
    for (const { name, value } of element.attributes) {
      if (name !== "color") replacement.setAttribute(name, value);
    }
    if (element.tagName === "FONT" && element.hasAttribute("color") && !replacement.style.color) {
      replacement.style.color = element.getAttribute("color");
    }
    if (replacement.tagName === "DEL") replacement.style.textDecoration = "line-through";
    replacement.append(...element.childNodes);
    element.replaceWith(replacement);
  }

  for (const div of body.querySelectorAll("div")) {
    if (div.querySelector("div, p, ul, ol, li, h3, h4")) continue;
    const paragraph = body.ownerDocument.createElement("p");
    for (const { name, value } of div.attributes) paragraph.setAttribute(name, value);
    paragraph.append(...div.childNodes);
    div.replaceWith(paragraph);
  }

  let paragraph;
  for (const node of [...body.childNodes]) {
    if (node.nodeType === 1 && /^(P|DIV|UL|OL|H3|H4)$/.test(node.tagName)) {
      paragraph = null;
    } else {
      if (!paragraph) {
        paragraph = body.ownerDocument.createElement("p");
        body.insertBefore(paragraph, node);
      }
      paragraph.append(node);
    }
  }
  for (const p of body.querySelectorAll("p")) {
    p.style.margin = "0";
    if (!p.textContent && p.querySelector("br")) p.replaceChildren(body.ownerDocument.createElement("br"));
  }
  return body.innerHTML;
}
