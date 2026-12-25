// @ts-check
import fs from "node:fs";
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

/** @type {(name: string, fallback?: any) => any} */
const generated = (name, fallback) => {
  const file = new URL(`./src/generated/${name}.json`, import.meta.url);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : fallback;
};
const apiSidebar = generated("sidebar", { label: "API Reference", items: [{ label: "Run `npm run docs:gen` first", link: "/" }] });
const extraSidebar = generated("extra-sidebar", []);
const packagesSidebar = generated("packages-sidebar");

/** @type {{ text: string, variant: "success" }} */
const NEW = { text: "new", variant: "success" };

export default defineConfig({
  site: "https://telegramsjs.dev",
  // Render pages in parallel: ~1100 link-preview images (src/pages/og) are generated at build time.
  build: { concurrency: 8 },
  integrations: [
    starlight({
      title: "Telegramsjs",
      description: "A powerful library for interacting with the Telegram Bot API",
      logo: { src: "./src/assets/mark.webp", alt: "Telegramsjs" },
      favicon: "/favicon.png",
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/Telegramsjs/telegramsjs" },
        { icon: "telegram", label: "Telegram", href: "https://t.me/sempaika_telegramsjs" },
        { icon: "discord", label: "Discord", href: "https://discord.gg/j8G7jhHMbs" },
      ],
      customCss: [
        "@fontsource-variable/inter",
        "@fontsource-variable/jetbrains-mono",
        "./src/styles/theme.css",
        "./src/styles/api.css",
        "./src/styles/sidebar.css",
        "./src/styles/effects.css",
        "./src/styles/search.css",
        "./src/styles/toc.css",
        "./src/styles/donate.css",
      ],
      components: {
        Head: "./src/components/Head.astro",
        ThemeSelect: "./src/components/ThemeSelect.astro",
        Footer: "./src/components/Footer.astro",
        EditLink: "./src/components/EditLink.astro",
        Sidebar: "./src/components/Sidebar.astro",
        SiteTitle: "./src/components/SiteTitle.astro",
      },
      expressiveCode: {
        styleOverrides: {
          borderRadius: "0.75rem",
          codeFontFamily: "'JetBrains Mono Variable', ui-monospace, monospace",
          uiFontFamily: "'Inter Variable', system-ui, sans-serif",
        },
      },
      editLink: { baseUrl: "https://github.com/telegramsjs/Documentation/edit/main/" },
      lastUpdated: false,
      pagination: true,
      sidebar: [
        {
          label: "Guide",
          items: [
            { label: "Introduction", slug: "guides/introduction", attrs: { "data-emoji": "🦜" } },
            { label: "Getting started", slug: "guides/getting-started", attrs: { "data-emoji": "🏁" } },
            {
              label: "Updating to 4.18",
              slug: "guides/update-4-18",
              badge: NEW,
              attrs: { "data-emoji": "✨" },
            },
            { label: "Docs CLI", slug: "guides/cli", attrs: { "data-emoji": "🧑‍💻" } },
            { label: "Changelog", slug: "changelog", attrs: { "data-emoji": "📜" } },
            { label: "Downloads", slug: "downloads", attrs: { "data-emoji": "📊" } },
          ],
        },
        {
          label: "Cookbook",
          items: [
            { label: "Run the examples", slug: "cookbook", attrs: { "data-emoji": "🧪" } },
            { label: "Keyboards and buttons", slug: "cookbook/keyboards", attrs: { "data-emoji": "⌨️" } },
            { label: "Dialogs", slug: "cookbook/dialogs", attrs: { "data-emoji": "💬" } },
            { label: "Files", slug: "cookbook/files", attrs: { "data-emoji": "🗂️" } },
            { label: "Errors and limits", slug: "cookbook/errors", attrs: { "data-emoji": "🚨" } },
            { label: "Telegram Stars", slug: "cookbook/stars", attrs: { "data-emoji": "🌟" } },
            { label: "Invite links", slug: "cookbook/invites", badge: NEW, attrs: { "data-emoji": "🔗" } },
            { label: "Sticker sets", slug: "cookbook/stickers", badge: NEW, attrs: { "data-emoji": "🐱" } },
            { label: "Channels and business", slug: "cookbook/channels", badge: NEW, attrs: { "data-emoji": "📢" } },
            { label: "Cooldowns and memory", slug: "cookbook/cooldown", badge: NEW, attrs: { "data-emoji": "⏳" } },
            { label: "Webhook", slug: "cookbook/webhook", attrs: { "data-emoji": "📡" } },
          ],
        },
        ...(packagesSidebar ? [packagesSidebar] : []),
        apiSidebar,
        ...extraSidebar,
      ],
    }),
  ],
});
