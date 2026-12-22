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

/** As `el`, for the parts of an SVG drawing; every property is an attribute. */
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/** A canvas's 2D drawing context. */
export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  return context;
}

/** A panel's list of choices: one list item per button. */
export function choiceList(...buttons: HTMLButtonElement[]): HTMLUListElement {
  const list = el('ul', {});
  for (const b of buttons) {
    const item = el('li', {});
    item.append(b);
    list.append(item);
  }
  return list;
}
