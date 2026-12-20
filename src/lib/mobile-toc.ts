/** Long pages have hundreds of headings: open the phone "On this page" list at the one being read. */
function followCurrentHeading() {
  const details = document.querySelector<HTMLDetailsElement>("#starlight__mobile-toc");
  const list = details?.querySelector<HTMLElement>(".dropdown");
  if (!details || !list) return;

  details.addEventListener("toggle", () => {
    const current = list.querySelector('a[aria-current="true"]');
    if (!details.open || !current) return;
    const offset = current.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - list.clientHeight / 2;
  });
}

export { followCurrentHeading };
