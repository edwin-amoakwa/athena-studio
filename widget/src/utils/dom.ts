type Attributes = Record<string, string>;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  // textContent, never innerHTML: message bodies are untrusted LLM output on someone else's site.
  if (text !== undefined) node.textContent = text;
  return node;
}
