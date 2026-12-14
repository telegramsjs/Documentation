const all = <T extends HTMLElement = HTMLElement>(selector: string, from: ParentNode = document) => [...from.querySelectorAll<T>(selector)];

const setText = (selector: string, text: string) => all(selector).forEach((e) => (e.textContent = text));

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), props);

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export { all, setText, el, isTyping, reducedMotion };
