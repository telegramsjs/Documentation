import { all, reducedMotion } from "./dom";

const words = (value: string) => value.trim().toLowerCase().split(/\s+/).filter(Boolean);

function liveFilter(input: HTMLInputElement, apply: () => void) {
  let frame = 0;
  input.addEventListener("input", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(apply);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    input.value = "";
    apply();
  });
}

const letterOf = (name: string) => (/[a-z]/i.test(name[0]) ? name[0].toUpperCase() : "#");

/** Enter in the filter field opens the first visible result. */
function openFirstOnEnter(input: HTMLInputElement, list: HTMLElement) {
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    all("li", list)
      .find((li) => !li.hidden && li.offsetParent)
      ?.querySelector("a")
      ?.click();
  });
}

function pressGroup(root: ParentNode, attr: string, pick: (value: string) => string, after: () => void) {
  const buttons = all<HTMLButtonElement>(`button[${attr}]`, root);
  for (const b of buttons)
    b.addEventListener("click", () => {
      const value = pick(b.getAttribute(attr)!);
      for (const x of buttons) x.setAttribute("aria-pressed", String(x.getAttribute(attr) === value));
      after();
    });
}

function countUp(root: ParentNode) {
  if (reducedMotion() || document.documentElement.dataset.perf === "low") return;
  all("[data-count]", root).forEach((el) => {
    const target = Number(el.dataset.count);
    const start = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      el.textContent = String(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export { words, liveFilter, letterOf, openFirstOnEnter, pressGroup, countUp };
