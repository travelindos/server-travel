import Hashids from 'hashids';
import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Article } from './article.entity';

export interface ArticleFaqItem {
  question: string;
  answer: string;
}

@Entity('article_translations')
@Index(['language_code', 'slug'])
export class ArticleTranslation {
  @PrimaryColumn()
  id: string;

  @BeforeInsert()
  generateId() {
    if (!this.id) {
      this.id = new Hashids(process.env.ID_SECRET, 10).encode(
        Date.now(),
        Math.floor(Math.random() * 10000),
      );
    }
  }

  @ManyToOne(() => Article, (article) => article.translations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'article_id' })
  article: Article;

  @Column()
  language_code: string;

  @Column()
  title: string;

  // Uniqueness per language is enforced in the service
  // (a DB unique index would conflict with soft-deleted rows).
  @Column()
  slug: string;

  @Column({ type: 'text', nullable: true })
  excerpt?: string;

  @Column({ type: 'longtext' })
  content: string;

  // ─── SEO ──────────────────────────────────────────────────────────────────
  @Column({ nullable: true })
  meta_title?: string; // <= 60 chars

  @Column({ nullable: true })
  meta_description?: string; // <= 160 chars, required to publish

  @Column({ nullable: true })
  focus_keyword?: string;

  @Column({ type: 'json', nullable: true })
  keywords?: string[];

  @Column({ nullable: true })
  og_image?: string; // falls back to article.thumbnail

  @Column({ nullable: true })
  og_image_alt?: string;

  // Optional override. Default canonical = {SITE_URL}/{lang}/articles/{slug}
  @Column({ nullable: true })
  canonical_url?: string;

  // ─── GEO (Generative Engine Optimization) ─────────────────────────────────
  // Q&A pairs (-> FAQPage JSON-LD) and short summary bullets are the content
  // formats most often quoted by AI answer engines.
  @Column({ type: 'json', nullable: true })
  faq?: ArticleFaqItem[];

  @Column({ type: 'json', nullable: true })
  key_takeaways?: string[];

  @Column({ type: 'int', default: 1 })
  reading_time_minutes: number;

  // ─── CTA ──────────────────────────────────────────────────────────────────
  @Column({ nullable: true })
  cta_label?: string;

  // Relative path without locale (e.g. /tours/bali-trip) or absolute URL
  @Column({ nullable: true })
  cta_url?: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  @DeleteDateColumn({ nullable: true })
  deleted_at: Date;
}
