import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import designs from './designs/designs.json';

/* CMSは未入力の項目を「なし」「空文字」「null」のいずれかで保存するため、同じ扱いにそろえる */
const text = z.string().nullish().transform((v) => v?.trim() ?? '');
const required = (label: string) => z.string({ error: `${label}を入力してください` }).trim().min(1, `${label}を入力してください`);
const flag = (initial: boolean) => z.boolean().nullish().transform((v) => v ?? initial);
const optionalDate = z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.date().optional());
const list = <T extends z.ZodType>(item: T) => z.array(item).nullish().transform((v) => v ?? []);
const slug = z.string().regex(/^[a-z][a-z0-9-]*$/, 'URL用の名前は、英小文字で始まる半角英数字とハイフンで入力してください');

const uniqueSlugs = (items: { slug: string }[], ctx: z.RefinementCtx) => {
  const seen = new Set<string>();
  for (const { slug } of items) {
    if (seen.has(slug)) ctx.addIssue({ code: 'custom', message: `URL用の名前「${slug}」が重複しています` });
    seen.add(slug);
  }
};

const image = z
  .object({ src: text, alt: text })
  .nullish()
  .transform((v) => v ?? { src: '', alt: '' });
const link = z.object({ label: required('リンクの文字'), url: required('リンク先') });
const seo = z
  .object({ title: text, description: text, image: text })
  .nullish()
  .transform((v) => v ?? { title: '', description: '', image: '' });
const section = z.object({ heading: required('見出し'), body: text, image, published: flag(true) });
/** 「サイトに表示する」がオフの項目を除く */
const shown = <T extends { published: boolean }>(items: T[]) => items.filter((i) => i.published);

const file = <T extends z.ZodType>(folder: string, name: string, schema: T) =>
  defineCollection({ loader: glob({ base: `./src/content/${folder}`, pattern: `${name}.yml` }), schema });

const page = <T extends z.ZodRawShape>(name: string, shape: T) =>
  file('pages', name, z.object({ title: required('ページ見出し'), lead: text, seo, ...shape }));

export const collections = {
  columns: defineCollection({
    loader: glob({ base: './src/content/columns', pattern: '**/*.md' }),
    schema: z.object({
      title: required('タイトル'),
      slug,
      status: z.enum(['draft', 'published']).default('draft'),
      date: z.coerce.date(),
      updated: optionalDate,
      category: required('カテゴリ'),
      tags: list(z.string()),
      thumbnail: image,
      excerpt: text,
      seo,
    }),
  }),

  /* 固定ページ */
  home: file('pages', 'home', z.object({
    hero: z.object({ heading: required('見出し'), body: text, image, ctas: list(link) }),
    guides: z.object({ heading: text, items: list(z.object({ title: required('案内の見出し'), body: text, url: required('リンク先') })) }).nullish().transform((v) => v ?? { heading: '', items: [] }),
    features: z.object({ heading: required('見出し'), items: list(z.object({ title: required('特長'), body: text })) }),
    results: z.object({ number: required('数字'), unit: text, heading: required('見出し'), body: text }),
    courses: z.object({ heading: required('見出し'), body: text }),
    schools: z.object({ heading: required('見出し'), body: text }),
    voices: z.object({ heading: required('見出し'), body: text }),
    columns: z.object({ heading: required('見出し'), body: text }),
    cta: z.object({ heading: required('見出し'), body: text }),
    seo,
  })),
  about: page('about', { sections: list(section).transform(shown), principles: z.object({ heading: required('見出し'), body: text, items: list(z.object({ title: required('名称'), body: text })) }) }),
  people: page('people', { people: list(z.object({ role: required('役職'), name: required('氏名'), kana: text, years: text, image, bio: text })) }),
  coursePage: page('courses', { note: text, flow: list(z.object({ title: required('手順の名前'), body: text })) }),
  schoolPage: page('schools', { note: text }),
  voicePage: page('voices', { note: text, empty: text }),
  faqPage: page('faq', {}),
  columnPage: page('columns', {}),
  contactPage: page('contact', { types: list(z.object({ value: slug, label: required('用件名') })), note: text, thanksHeading: required('完了画面の見出し'), thanksBody: text }),
  privacy: page('privacy', { sections: list(section).transform(shown), updated: text }),
  legal: page('legal', { rows: list(z.object({ label: required('項目名'), body: text, published: flag(true) })).transform(shown) }),

  /* 並び替えできる一覧 */
  courses: file('lists', 'courses', z.object({
    items: list(z.object({
      name: required('コース名'), slug, published: flag(true), summary: text,
      price: text, extraFees: list(z.object({ label: required('費用名'), price: required('金額') })),
      duration: text, format: text, target: text, body: text,
      curriculum: list(z.object({ title: required('分類'), body: text })), note: text, image, seo,
    })).superRefine(uniqueSlugs),
  })),
  schools: file('lists', 'schools', z.object({
    items: list(z.object({
      name: required('校舎名'), slug, published: flag(true), headquarters: flag(false),
      prefecture: required('都道府県'), address: text, postalCode: text, phones: list(z.string()),
      email: text, website: text, instructor: text, summary: text, body: text, hours: text, mapUrl: text, image, gallery: list(image), seo,
    })).superRefine(uniqueSlugs),
  })),
  voices: file('lists', 'voices', z.object({
    items: list(z.object({
      name: required('表示名'), area: text, body: required('本文'), image,
      consent: flag(false), featured: flag(false), published: flag(false),
    })),
  })),
  faq: file('lists', 'faq', z.object({
    items: list(z.object({ question: required('質問'), answer: required('回答'), category: text, published: flag(true) })),
  })),

  /* サイト設定 */
  site: file('settings', 'site', z.object({
    name: required('サイト名'), tagline: text, logo: image, icon: text, orgName: required('運営者名'),
    phone: text, hours: text, email: text, postalCode: text, region: text, locality: text, street: text,
    sns: list(link.extend({ image: text })), footerNote: text, trademark: text,
  })),
  design: file('settings', 'design', z.object({ active: z.enum(designs.map((d) => d.id), 'デザインの一覧にない名前です'), switcher: flag(false) })),
  navigation: file('settings', 'navigation', z.object({ header: list(link), footer: list(link) })),
  banner: file('settings', 'banner', z.object({ enabled: flag(false), text, url: text, start: optionalDate, end: optionalDate })),
  seo: file('settings', 'seo', z.object({ indexable: flag(false), titleSuffix: text, description: required('説明文'), image: text })),
  taxonomy: file('settings', 'taxonomy', z.object({
    categories: list(z.object({ name: required('カテゴリ名'), slug })).superRefine(uniqueSlugs),
    tags: list(z.object({ name: required('タグ名'), slug })).superRefine(uniqueSlugs),
  })),
};
