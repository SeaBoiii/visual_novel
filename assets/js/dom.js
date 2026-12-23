// Small DOM helpers shared by the player and the editor.

/** h("button.big", { onclick, title }, "Text", otherNode) */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split(".");
  const node = document.createElement(name || "div");
  if (classes.length) node.className = classes.join(" ");
  if (props instanceof Node || typeof props !== "object" || Array.isArray(props) || props === null) {
    children.unshift(props);
    props = {};
  }
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.classList.add(...String(value).split(" ").filter(Boolean));
    else if (key === "style") node.style.cssText = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key === "svg") node.innerHTML = value; // only ever our own drawings
    // Not node.onclick: there, a handler that happens to return false cancels the event.
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== "list") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export const $ = (selector, root = document) => root.querySelector(selector);

/**
 * Story text → DOM. `*word*` becomes <em>, and every word gets its own span so
 * that the player can fade them in one after another. Never parsed as HTML.
 */
export function prose(text) {
  const fragment = document.createDocumentFragment();
  let index = 0;
  text.split(/(\*[^*]+\*)/).forEach((part) => {
    if (!part) return;
    const emphasised = part.length > 2 && part.startsWith("*") && part.endsWith("*");
    const target = emphasised ? document.createElement("em") : fragment;
    for (const word of (emphasised ? part.slice(1, -1) : part).split(/(\s+)/)) {
      if (!word) continue;
      if (/^\s+$/.test(word)) {
        target.append(" ");
        continue;
      }
      const span = document.createElement("span");
      span.className = "w";
      span.style.setProperty("--i", index++);
      span.textContent = word;
      target.append(span);
    }
    if (emphasised) fragment.append(target);
  });
  return fragment;
}

/** The same markup, without the wrappers. For the log and for titles. */
export const plain = (text) => text.replace(/\*([^*]+)\*/g, "$1");

export function rich(text) {
  const fragment = document.createDocumentFragment();
  for (const part of text.split(/(\*[^*]+\*)/)) {
    if (/^\*[^*]+\*$/.test(part)) fragment.append(h("em", part.slice(1, -1)));
    else if (part) fragment.append(part);
  }
  return fragment;
}
