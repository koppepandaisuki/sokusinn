import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getColumns, single } from '@/lib/content';

export async function GET(context: APIContext) {
  const site = await single('site');
  const page = await single('columnPage');
  const posts = await getColumns();
  return rss({
    title: `${site.name} ${page.title}`,
    description: page.lead || site.name,
    site: context.site!,
    customData: '<language>ja</language>',
    items: posts.map(({ data }) => ({
      title: data.title,
      description: data.excerpt,
      pubDate: data.date,
      link: `/column/${data.slug}/`,
    })),
  });
}
