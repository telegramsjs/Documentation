export interface Item {
  n: string;
  k: string;
  h: string;
  d: string;
  g: string;
  f: string;
  m: number;
  dep?: boolean;
  int?: boolean;
}

export interface Section {
  label: string;
  parent?: string;
  top?: string;
  kind?: string;
  folder: string;
  href: string;
  count: number;
  kinds: Record<string, number>;
  sample: { n: string; h: string; k: string }[];
}

export interface Stats {
  packageName?: string;
  version?: string;
  date?: string;
  total: number;
  members: number;
  kinds: Record<string, number>;
  kindLabels: Record<string, [string, string]>;
  sections: Section[];
  labels: { generatedFrom?: string };
}

const first = <T>(mod: Record<string, unknown>, fallback: T) => (Object.values(mod)[0] as T) ?? fallback;

export const stats = first<Stats>(import.meta.glob("../generated/stats.json", { eager: true, import: "default" }), {
  total: 0,
  members: 0,
  kinds: {},
  kindLabels: {},
  sections: [],
  labels: {},
});
export const items = first<Item[]>(import.meta.glob("../generated/explorer.json", { eager: true, import: "default" }), []);

export const KIND_ICON: Record<string, string> = {
  class: "C",
  interface: "I",
  type: "T",
  enum: "E",
  function: "F",
  variable: "K",
  namespace: "N",
};
export const KINDS = Object.keys(KIND_ICON).filter((k) => stats.kinds[k]);
export const kindName = (k: string, plural = false) => stats.kindLabels[k]?.[plural ? 1 : 0] ?? k;

export const KIND_BLURB: Record<string, string> = {
  class: "Clients, structures, builders and collectors you work with every day.",
  interface: "Options, event maps and data shapes.",
  type: "Unions, resolvables and handy helper types.",
  enum: "Fixed sets of named values.",
  function: "Standalone helpers.",
  variable: "Runtime constants: events, styles, flags, defaults.",
  namespace: "Grouped declarations.",
};
