/** メニューの分け方。上部・フッターのメニューで、各分野の子ページを同じ並びで出すために使う */
import { getCourses, getNavigation, getSchools, groupByRegion, single } from '@/lib/content';

export interface Child { label: string; url: string }
export interface Group { label: string; url: string; lead?: string; children: Child[]; regions?: { name: string; children: Child[] }[] }

export async function getGroups(): Promise<Group[]> {
  const nav = await getNavigation();
  const about = nav.footer.filter((n) => /^\/(history|outline)\//.test(n.url));
  const courses = (await getCourses()).map((c) => ({ label: c.name, url: `/course/${c.slug}/` }));
  const regions = groupByRegion(await getSchools()).map((r) => ({ name: r.name, children: r.schools.map((s) => ({ label: s.name, url: `/school/${s.slug}/` })) }));
  const pages: Record<string, () => Promise<Partial<Group>>> = {
    '/history/': async () => ({ lead: (await single('about')).lead, children: about }),
    '/course/': async () => ({ lead: (await single('coursePage')).lead, children: courses }),
    '/school/': async () => ({ lead: (await single('schoolPage')).lead, regions }),
  };
  return Promise.all(nav.header.map(async (n) => ({ ...n, children: [], ...(await pages[n.url]?.()) })));
}
