/** Small DOM helpers for the HUD's HTML. */

export function button(text: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', { textContent: text });
  node.addEventListener('click', onClick);
  return node;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string>,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className' || key === 'textContent' || key === 'id') node[key] = value;
    else node.setAttribute(key, value);
  }
  return node;
}
