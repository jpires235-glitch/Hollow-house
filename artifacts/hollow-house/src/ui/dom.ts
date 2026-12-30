type Attrs = {
  class?: string; text?: string; disabled?: boolean; onClick?: () => void;
  type?: string; min?: number; max?: number; step?: number; value?: string | number;
  ariaLabel?: string; onInput?: (event: Event) => void;
};

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs.class) node.className = attrs.class;
  if (attrs.text !== undefined) node.textContent = attrs.text;
  if (attrs.disabled) (node as HTMLButtonElement).disabled = true;
  if (attrs.onClick) node.addEventListener('click', attrs.onClick);
  if (attrs.type && node instanceof HTMLInputElement) node.type = attrs.type;
  if (attrs.min !== undefined && node instanceof HTMLInputElement) node.min = String(attrs.min);
  if (attrs.max !== undefined && node instanceof HTMLInputElement) node.max = String(attrs.max);
  if (attrs.step !== undefined && node instanceof HTMLInputElement) node.step = String(attrs.step);
  if (attrs.value !== undefined && node instanceof HTMLInputElement) node.value = String(attrs.value);
  if (attrs.ariaLabel) node.setAttribute('aria-label', attrs.ariaLabel);
  if (attrs.onInput) node.addEventListener('input', attrs.onInput);
  node.append(...children);
  return node;
}
export const meter = (label: string, value: number, color: string, max = 100): HTMLElement => {
  const fill = el('i');
  fill.style.width = `${Math.max(0, (value / max) * 100)}%`;
  fill.style.background = color;
  return el('div', { class: 'meter' }, el('span', { text: label }), el('b', {}, fill), el('em', { text: String(Math.round(value)) }));
};
