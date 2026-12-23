import type { APIContext } from 'astro';

// 検索結果に出すかどうかは各ページの noindex(サイト設定)で制御する。
// ここで全体を拒否すると noindex 自体が読まれなくなるため、管理画面だけを対象外にする。
export const GET = ({ site }: APIContext) =>
  new Response(`User-agent: *\nDisallow: /admin/\nDisallow: /api/\nDisallow: /oauth/\n\nSitemap: ${new URL('/sitemap-index.xml', site)}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
