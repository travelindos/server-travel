import { Article } from './entities/article.entity';
import { ArticleTranslation } from './entities/article-translation.entity';

const DEFAULT_SITE_URL = 'https://pacifictravelindo.com';
const SITE_NAME = 'Pacific Travelindo';

const OG_LOCALES: Record<string, string> = {
  id: 'id_ID',
  en: 'en_US',
  tr: 'tr_TR',
};

export function getSiteUrl(): string {
  return (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

/** Public URL pattern: /{locale}/articles/{slug} */
export function buildArticleUrl(language: string, slug: string): string {
  return `${getSiteUrl()}/${language}/articles/${slug}`;
}

export function toAbsoluteUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return `${getSiteUrl()}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** Exact language -> English -> first available. */
export function pickTranslation(
  translations: ArticleTranslation[] | undefined,
  language?: string,
): ArticleTranslation | undefined {
  if (!translations?.length) return undefined;
  return (
    (language && translations.find((t) => t.language_code === language)) ||
    translations.find((t) => t.language_code === 'en') ||
    translations[0]
  );
}

export function stripHtml(html: string): string {
  return (html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function calculateReadingTime(content: string): number {
  const words = stripHtml(content).split(' ').filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/** Cut at a word boundary (no half words), adding an ellipsis when shortened. */
export function truncateAtWord(text: string, max: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:!-]+$/, '')}…`;
}

/** Auto excerpt: first ~200 chars of the article body. */
export function autoExcerpt(content: string): string {
  return truncateAtWord(stripHtml(content), 200);
}

/** Auto meta description: excerpt if present, otherwise the body, max 160 chars. */
export function autoMetaDescription(excerpt: string | undefined, content: string): string {
  return truncateAtWord(excerpt?.trim() || stripHtml(content), 160);
}

export function buildArticleSeo(article: Article, translation: ArticleTranslation) {
  const lang = translation.language_code;
  const canonical = translation.canonical_url || buildArticleUrl(lang, translation.slug);
  const title = truncateAtWord(translation.meta_title || translation.title, 60);
  const description = truncateAtWord(
    translation.meta_description || translation.excerpt || stripHtml(translation.content),
    160,
  );
  const image = toAbsoluteUrl(translation.og_image || article.thumbnail);
  const robots = article.no_index ? 'noindex, nofollow' : 'index, follow';

  // hreflang alternates (one per available translation + x-default)
  const alternates = (article.translations || []).map((t) => ({
    hreflang: t.language_code,
    href: t.canonical_url || buildArticleUrl(t.language_code, t.slug),
  }));
  const defaultAlt = alternates.find((a) => a.hreflang === 'en') || alternates[0];
  if (defaultAlt) alternates.push({ hreflang: 'x-default', href: defaultAlt.href });

  // ─── JSON-LD ──────────────────────────────────────────────────────────────
  const publisher = {
    '@type': 'Organization',
    name: SITE_NAME,
    url: getSiteUrl(),
    ...(process.env.SITE_LOGO_URL
      ? { logo: { '@type': 'ImageObject', url: process.env.SITE_LOGO_URL } }
      : {}),
  };

  const authorName = (article.author as any)?.name;
  const articleLd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: translation.title.slice(0, 110),
    description,
    abstract: translation.excerpt || undefined,
    inLanguage: lang,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    url: canonical,
    image: image ? [image] : undefined,
    datePublished: (article.published_at || article.created_at)?.toISOString?.(),
    dateModified: (translation.updated_at || article.updated_at)?.toISOString?.(),
    author: authorName
      ? { '@type': 'Person', name: authorName }
      : { '@type': 'Organization', name: SITE_NAME, url: getSiteUrl() },
    publisher,
    keywords: translation.keywords?.length ? translation.keywords.join(', ') : undefined,
    articleSection: article.category?.name || undefined,
    timeRequired: `PT${translation.reading_time_minutes || 1}M`,
  };

  // Geo targeting: tell search/AI engines which place the article is about
  if (article.state || article.country) {
    const place: Record<string, any> = {
      '@type': 'Place',
      name: [article.state?.name, article.country?.name].filter(Boolean).join(', '),
    };
    if (article.country?.iso) {
      place.address = {
        '@type': 'PostalAddress',
        ...(article.state?.name ? { addressRegion: article.state.name } : {}),
        addressCountry: article.country.iso,
      };
    }
    if (article.state?.latitude && article.state?.longitude) {
      place.geo = {
        '@type': 'GeoCoordinates',
        latitude: Number(article.state.latitude),
        longitude: Number(article.state.longitude),
      };
    }
    articleLd.contentLocation = place;
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${getSiteUrl()}/${lang}` },
      { '@type': 'ListItem', position: 2, name: 'Articles', item: `${getSiteUrl()}/${lang}/articles` },
      { '@type': 'ListItem', position: 3, name: translation.title, item: canonical },
    ],
  };

  const jsonLd: Record<string, any>[] = [articleLd, breadcrumbLd];

  if (translation.faq?.length) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: translation.faq.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }

  return {
    title,
    description,
    canonical,
    robots,
    og: {
      type: 'article',
      site_name: SITE_NAME,
      locale: OG_LOCALES[lang] || lang,
      title,
      description,
      url: canonical,
      image,
      image_alt: translation.og_image_alt || translation.title,
      published_time: article.published_at,
      modified_time: translation.updated_at || article.updated_at,
    },
    alternates,
    json_ld: JSON.parse(JSON.stringify(jsonLd)), // drop undefined values
  };
}
