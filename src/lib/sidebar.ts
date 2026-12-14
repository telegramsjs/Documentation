import type { SidebarLinks } from "./sidebar-links";

const lazyLinks = Object.values(import.meta.glob<SidebarLinks>("../generated/sidebar-links.json", { eager: true, import: "default" }))[0];

const links = (e: any): any[] => (e.type === "link" ? [e] : e.entries.flatMap(links));
const isOverview = (l: any) => "data-overview" in (l.attrs ?? {});

/** Key of the group in sidebar-links.json: the address of its Overview page. */
const lazyKey = (href?: string) => {
  if (!href) return;
  const key = href.slice(import.meta.env.BASE_URL.length).replace(/^\/|\/$/g, "");
  return lazyLinks?.[key] ? key : undefined;
};

export { links, isOverview, lazyKey };
