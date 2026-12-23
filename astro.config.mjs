// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // 本番ドメイン。canonical・OGP・サイトマップのURLはすべてここから作られます。
  site: 'https://sokusinn.com',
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
