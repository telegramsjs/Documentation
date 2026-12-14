// @ts-check
import fs from "node:fs";
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

const sidebarFile = new URL("./src/generated/sidebar.json", import.meta.url);
const apiSidebar = fs.existsSync(sidebarFile)
  ? JSON.parse(fs.readFileSync(sidebarFile, "utf8"))
  : { label: "API Reference", items: [{ label: "Run `npm run docs:gen` first", link: "/" }] };
// Sections after API Reference: Telegram (Bot API + @telegram.ts/types).
const extraSidebarFile = new URL("./src/generated/extra-sidebar.json", import.meta.url);
const extraSidebar = fs.existsSync(extraSidebarFile) ? JSON.parse(fs.readFileSync(extraSidebarFile, "utf8")) : [];
// Packages (formatters, collection…) come right after Guide.
const packagesSidebarFile = new URL("./src/generated/packages-sidebar.json", import.meta.url);
const packagesSidebar = fs.existsSync(packagesSidebarFile) ? [JSON.parse(fs.readFileSync(packagesSidebarFile, "utf8"))] : [];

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
            { label: "Introduction", slug: "guides/introduction", attrs: { "data-emoji": "👋" } },
            { label: "Getting started", slug: "guides/getting-started", attrs: { "data-emoji": "🚀" } },
            { label: "Docs CLI", slug: "guides/cli", attrs: { "data-emoji": "⌨️" } },
            { label: "Changelog", slug: "changelog", attrs: { "data-emoji": "📝" } },
          ],
        },
        {
          label: "Cookbook",
          items: [
            { label: "Run the examples", slug: "cookbook", attrs: { "data-emoji": "🍳" } },
            { label: "Keyboards and buttons", slug: "cookbook/keyboards", attrs: { "data-emoji": "🎛️" } },
            { label: "Dialogs", slug: "cookbook/dialogs", attrs: { "data-emoji": "💬" } },
            { label: "Files", slug: "cookbook/files", attrs: { "data-emoji": "📎" } },
            { label: "Errors and limits", slug: "cookbook/errors", attrs: { "data-emoji": "🛟" } },
            { label: "Telegram Stars", slug: "cookbook/stars", attrs: { "data-emoji": "⭐" } },
            { label: "Webhook", slug: "cookbook/webhook", attrs: { "data-emoji": "🪝" } },
          ],
        },
        ...packagesSidebar,
        apiSidebar,
        ...extraSidebar,
      ],
    }),
  ],
});
