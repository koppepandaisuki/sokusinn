import type { School } from './content';

type Json = Record<string, unknown>;
const SITE = import.meta.env.SITE;
export const absolute = (path: string) => new URL(path, SITE).href;

/** 値が空の項目を取り除く(空の構造化データはエラー扱いになるため) */
const compact = (o: Json): Json =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && v.length === 0)));

/** 「+81」形式ではなく国内表記のまま載せる */
const postalAddress = (a: { region: string; locality?: string; street: string; postalCode: string }) =>
  compact({ '@type': 'PostalAddress', addressCountry: 'JP', addressRegion: a.region, addressLocality: a.locality, streetAddress: a.street, postalCode: a.postalCode });

export const organization = (site: {
  orgName: string; phone: string; email: string; region: string; locality: string; street: string; postalCode: string;
  sns: { url: string }[]; logo: { src: string };
}): Json =>
  compact({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': absolute('/#organization'),
    name: site.orgName,
    url: absolute('/'),
    logo: site.logo.src && absolute(site.logo.src),
    telephone: site.phone,
    email: site.email,
    address: postalAddress(site),
    sameAs: site.sns.map((s) => s.url),
  });

export const localBusiness = (school: School, orgName: string): Json =>
  compact({
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': absolute(`/school/${school.slug}/#school`),
    name: `${orgName} ${school.name}`,
    url: absolute(`/school/${school.slug}/`),
    telephone: school.phones[0],
    email: school.email,
    image: school.image.src && absolute(school.image.src),
    address: postalAddress({ region: school.prefecture, street: school.address, postalCode: school.postalCode }),
    sameAs: school.website ? [school.website] : [],
    parentOrganization: { '@id': absolute('/#organization') },
  });

export const article = (a: { title: string; description: string; url: string; image: string; date: Date; updated?: Date; orgName: string }): Json =>
  compact({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.description,
    image: a.image && absolute(a.image),
    datePublished: a.date.toISOString(),
    dateModified: (a.updated ?? a.date).toISOString(),
    mainEntityOfPage: absolute(a.url),
    author: { '@type': 'Organization', name: a.orgName, url: absolute('/') },
    publisher: { '@id': absolute('/#organization') },
  });

export const faqPage = (items: { question: string; answer: string }[]): Json => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((i) => ({ '@type': 'Question', name: i.question, acceptedAnswer: { '@type': 'Answer', text: i.answer } })),
});

export const breadcrumbs = (items: { label: string; url: string }[]): Json => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.label, item: absolute(i.url) })),
});
