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
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Country } from '../../locations/entities/country.entity';
import { State } from '../../locations/entities/state.entity';
import { User } from '../../users/entities/user.entity';
import { ArticleCategory } from './article-category.entity';
import { ArticleTranslation } from './article-translation.entity';

export enum ArticleStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

@Entity('articles')
export class Article {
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

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'author_id' })
  author?: User;

  @ManyToOne(() => ArticleCategory, (category) => category.articles, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'category_id' })
  category?: ArticleCategory;

  // ─── Geo targeting (GEO / local SEO) ──────────────────────────────────────
  @ManyToOne(() => Country, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'country_id' })
  country?: Country;

  @ManyToOne(() => State, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'state_id' })
  state?: State;

  @Column({ nullable: true })
  thumbnail?: string;

  @Index()
  @Column({
    type: 'enum',
    enum: ArticleStatus,
    default: ArticleStatus.DRAFT,
  })
  status: ArticleStatus;

  @Index()
  @Column({ type: 'timestamp', nullable: true })
  published_at?: Date | null;

  @Column({ default: false })
  is_featured: boolean;

  // true => <meta robots="noindex"> and excluded from the sitemap
  @Column({ default: false })
  no_index: boolean;

  @Column({ default: 0 })
  view_count: number;

  @OneToMany(() => ArticleTranslation, (translation) => translation.article)
  translations: ArticleTranslation[];

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  @DeleteDateColumn({ nullable: true })
  deleted_at: Date;
}
