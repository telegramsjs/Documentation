import { all, calm } from "./dom";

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

/** Hides the rows that fail `test`, then updates the counter and the "nothing found" block. */
function showMatching<Row extends { li: HTMLElement }>(rows: Row[], test: (row: Row) => boolean, counter: HTMLElement, empty: HTMLElement) {
  let shown = 0;
  for (const row of rows) {
    const hide = !test(row);
    // Writing the same value still costs a style recalculation on long lists
    if (row.li.hidden !== hide) row.li.hidden = hide;
    if (!hide) shown++;
  }
  counter.textContent = String(shown);
  empty.hidden = shown > 0;
  return shown;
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
  if (calm()) return;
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

export { words, liveFilter, showMatching, letterOf, openFirstOnEnter, pressGroup, countUp };
