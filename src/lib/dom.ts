const all = <T extends HTMLElement = HTMLElement>(selector: string, from: ParentNode = document) => [...from.querySelectorAll<T>(selector)];

const setText = (selector: string, text: string) => all(selector).forEach((e) => (e.textContent = text));

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), props);

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** No motion for its own sake: "reduce motion", a weak device or effects switched off in the ✨ menu. */
const calm = () => {
  const { perf, fx } = document.documentElement.dataset;
  return reducedMotion() || perf === "low" || fx === "off";
};

/** Runs once, when the element comes near the screen: work for the parts of a page nobody scrolls to is skipped. */
function onVisible(element: Element, run: () => void) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      run();
    },
    { rootMargin: "300px" },
  );
  observer.observe(element);
}

export { all, setText, el, isTyping, reducedMotion, calm, onVisible };
