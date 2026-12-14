import { all, el } from "./dom";

/** label, page folder, kind, badge text, badge variant */
type LinkRow = [label: string, slug: string, kind: string, badge?: string, variant?: string];
/** Group address → its links. Written by cli/lib/render.mjs. */
type SidebarLinks = Record<string, LinkRow[]>;

const [importLinks] = Object.values(import.meta.glob<SidebarLinks>("../generated/sidebar-links.json", { import: "default" }));
let request: Promise<SidebarLinks> | undefined;

function loadLinks() {
  request ??= importLinks().catch((error) => {
    // Lost connection: let the next attempt start over
    request = undefined;
    throw error;
  });
  return request;
}

function createItem(group: string, [label, slug, kind, badge, variant]: LinkRow) {
  const link = el("a", { href: `${import.meta.env.BASE_URL}${group}/${slug}/` });
  link.dataset.kind = kind;
  link.append(el("span", { textContent: label }));
  if (badge) link.append(el("em", { textContent: badge, className: variant }));

  const item = el("li");
  item.append(link);
  return item;
}

/** Add the links that were left out of the page to every group inside `root`. */
async function fillGroups(root: ParentNode) {
  if (!root.querySelector("[data-lazy]")) return;
  const links = await loadLinks();

  for (const list of all("[data-lazy]", root)) {
    const group = list.dataset.lazy!;
    list.removeAttribute("data-lazy");
    list.append(...links[group].map((row) => createItem(group, row)));
  }
}

export { fillGroups, loadLinks };
export type { SidebarLinks };
