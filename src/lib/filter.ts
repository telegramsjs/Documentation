export const words = (value: string) => value.trim().toLowerCase().split(/\s+/).filter(Boolean);

export function liveFilter(input: HTMLInputElement, apply: () => void) {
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

export function pressGroup(root: ParentNode, attr: string, pick: (value: string) => string, after: () => void) {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>(`button[${attr}]`)];
  for (const b of buttons)
    b.addEventListener("click", () => {
      const value = pick(b.getAttribute(attr)!);
      for (const x of buttons) x.setAttribute("aria-pressed", String(x.getAttribute(attr) === value));
      after();
    });
}

export function countUp(root: ParentNode) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.perf === "low") return;
  root.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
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
