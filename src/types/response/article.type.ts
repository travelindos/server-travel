import { ResponseModel } from './response.type';

export class ArticleCategoryData {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  order_index: number;
  created_at?: Date;
  updated_at?: Date;
}

export class ArticleFaqData {
  question: string;
  answer: string;
}

export class ArticleTranslationData {
  id?: string;
  language_code: string;
  title: string;
  slug: string;
  url?: string;
  excerpt?: string | null;
  content?: string; // detail only
  meta_title?: string | null;
  meta_description?: string | null;
  focus_keyword?: string | null;
  keywords?: string[];
  og_image?: string | null;
  og_image_alt?: string | null;
  canonical_url?: string | null;
  faq?: ArticleFaqData[];
  key_takeaways?: string[];
  reading_time_minutes?: number;
  cta_label?: string | null;
  cta_url?: string | null;
}

export class ArticleSeoData {
  title: string;
  description: string;
  canonical: string;
  robots: string;
  og: Record<string, any>;
  alternates: { hreflang: string; href: string }[];
  json_ld: Record<string, any>[];
}

export class ArticleData {
  id: string;
  category_id: string | null;
  country_id: string | null;
  state_id: string | null;
  author_id: string | null;
  thumbnail: string | null;
  status: string;
  published_at: Date | null;
  is_featured: boolean;
  no_index: boolean;
  view_count: number;
  translations: ArticleTranslationData[];
  seo?: ArticleSeoData | null; // detail only
  created_at?: Date;
  updated_at?: Date;
}

export class ArticleResponse extends ResponseModel<ArticleData> {
  message: string;
  data?: ArticleData | ArticleData[] | any;
}

export class ArticleCategoryResponse extends ResponseModel<ArticleCategoryData> {
  message: string;
  data?: ArticleCategoryData | ArticleCategoryData[] | any;
}
