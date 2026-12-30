// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// 公開中のデザイン以外を作るときは true(scripts/build-designs.mjs が設定する)
const candidate = process.env.DESIGN_CANDIDATE === '1';

export default defineConfig({
  // canonical・OGP・サイトマップのURLはすべてここから作られます。
  // 独自ドメインへ切り替えるときは、Cloudflare Pagesの環境変数 SITE_URL で上書きします。
  site: process.env.SITE_URL || 'https://sokusinn.pages.dev',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 画像などの共通ファイルとサイトマップは、公開中のデザインと一緒に1回だけ書き出す
  publicDir: candidate ? './src/generated/empty' : './public',
  integrations: candidate ? [] : [
    sitemap({
      filter: (page) => !/\/(contact\/thanks|404)\/$/.test(page),
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
