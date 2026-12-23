// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // canonical・OGP・サイトマップのURLはすべてここから作られます。
  // 独自ドメインへ切り替えるときは、Cloudflare Pagesの環境変数 SITE_URL で上書きします。
  site: process.env.SITE_URL || 'https://sokusinn.pages.dev',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [
    sitemap({
      filter: (page) => !/\/(contact\/thanks|404)\/$/.test(page),
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
