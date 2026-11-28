import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { DataSource, EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { Logger } from 'winston';
import { Country } from '../locations/entities/country.entity';
import { State } from '../locations/entities/state.entity';
import { ArticleResponse } from '../../types/response/article.type';
import {
  autoExcerpt,
  autoMetaDescription,
  buildArticleSeo,
  buildArticleUrl,
  calculateReadingTime,
  pickTranslation,
  stripHtml,
} from './article-seo.builder';
import {
  ArticleTranslationDto,
  CreateArticleDto,
  FilterArticleDto,
  UpdateArticleDto,
} from './dto/article.dto';
import { ArticleCategory } from './entities/article-category.entity';
import { ArticleTranslation } from './entities/article-translation.entity';
import { Article, ArticleStatus } from './entities/article.entity';

/** URL-safe slug. Strips diacritics (ç, ş, ğ, ü, ö, ı …) instead of dropping letters. */
export function generateSlug(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type PreparedTranslation = ArticleTranslationDto & {
  slug: string;
  excerpt: string;
  meta_description: string;
  reading_time_minutes: number;
};

@Injectable()
export class ArticlesService {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER) private readonly logger: Logger,
    @InjectRepository(Article)
    private readonly articleRepository: Repository<Article>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Query builders (always 1 query, no lazy relations) ──────────────────
  /**
   * List query: loads only the columns the list needs. `content` (longtext) and
   * sensitive user columns (email, password, …) are never selected.
   */
  private listQuery(): SelectQueryBuilder<Article> {
    return this.articleRepository
      .createQueryBuilder('article')
      .leftJoin('article.category', 'category')
      .addSelect(['category.id'])
      .leftJoin('article.author', 'author')
      .addSelect(['author.id'])
      .leftJoin('article.country', 'country')
      .addSelect(['country.id'])
      .leftJoin('article.state', 'state')
      .addSelect(['state.id'])
      .leftJoin('article.translations', 'translations')
      .addSelect([
        'translations.id',
        'translations.language_code',
        'translations.title',
        'translations.slug',
        'translations.excerpt',
        'translations.meta_description',
        'translations.og_image',
        'translations.reading_time_minutes',
        'translations.cta_label',
        'translations.cta_url',
        'translations.updated_at',
      ]);
  }

  /** Detail query: full translations (incl. content) + geo data for JSON-LD. */
  private detailQuery(): SelectQueryBuilder<Article> {
    return this.articleRepository
      .createQueryBuilder('article')
      .leftJoinAndSelect('article.category', 'category')
      .leftJoin('article.author', 'author')
      .addSelect(['author.id', 'author.name'])
      .leftJoin('article.country', 'country')
      .addSelect(['country.id', 'country.name', 'country.iso'])
      .leftJoin('article.state', 'state')
      .addSelect(['state.id', 'state.name', 'state.latitude', 'state.longitude'])
      .leftJoinAndSelect('article.translations', 'translations');
  }

  private applyPublicVisibility(qb: SelectQueryBuilder<Article>) {
    qb.andWhere('article.status = :published', { published: ArticleStatus.PUBLISHED });
    qb.andWhere('(article.published_at IS NULL OR article.published_at <= :now)', {
      now: new Date(),
    });
  }

  private isPubliclyVisible(article: Article): boolean {
    return (
      article.status === ArticleStatus.PUBLISHED &&
      (!article.published_at || article.published_at <= new Date())
    );
  }

  // ─── Mappers ──────────────────────────────────────────────────────────────
  private mapCommon(article: Article) {
    return {
      id: article.id,
      category_id: article.category?.id ?? null,
      country_id: article.country?.id ?? null,
      state_id: article.state?.id ?? null,
      author_id: article.author?.id ?? null,
      thumbnail: article.thumbnail ?? null,
      status: article.status,
      published_at: article.published_at ?? null,
      is_featured: article.is_featured,
      no_index: article.no_index,
      view_count: article.view_count,
      created_at: article.created_at,
      updated_at: article.updated_at,
    };
  }

  /** Lightweight shape for lists: no content / faq / seo block. */
  private mapToListData(article: Article): any {
    return {
      ...this.mapCommon(article),
      translations:
        article.translations?.map((t) => ({
          id: t.id,
          language_code: t.language_code,
          title: t.title,
          slug: t.slug,
          url: buildArticleUrl(t.language_code, t.slug),
          excerpt: t.excerpt ?? null,
          meta_description: t.meta_description ?? null,
          og_image: t.og_image ?? null,
          reading_time_minutes: t.reading_time_minutes,
          cta_label: t.cta_label ?? null,
          cta_url: t.cta_url ?? null,
        })) || [],
    };
  }

  /** Full shape for detail pages, including the ready-to-render `seo` block. */
  private mapToDetailData(article: Article, translation?: ArticleTranslation): any {
    const current = translation ?? pickTranslation(article.translations);
    return {
      ...this.mapCommon(article),
      translations:
        article.translations?.map((t) => ({
          id: t.id,
          language_code: t.language_code,
          title: t.title,
          slug: t.slug,
          url: buildArticleUrl(t.language_code, t.slug),
          excerpt: t.excerpt ?? null,
          content: t.content,
          meta_title: t.meta_title ?? null,
          meta_description: t.meta_description ?? null,
          focus_keyword: t.focus_keyword ?? null,
          keywords: t.keywords ?? [],
          og_image: t.og_image ?? null,
          og_image_alt: t.og_image_alt ?? null,
          canonical_url: t.canonical_url ?? null,
          faq: t.faq ?? [],
          key_takeaways: t.key_takeaways ?? [],
          reading_time_minutes: t.reading_time_minutes,
          cta_label: t.cta_label ?? null,
          cta_url: t.cta_url ?? null,
        })) || [],
      seo: current ? buildArticleSeo(article, current) : null,
    };
  }

  // ─── Explicit field pickers (prevents mass assignment) ────────────────────
  private pickTranslationFields(p: PreparedTranslation) {
    return {
      language_code: p.language_code,
      title: p.title.trim(),
      slug: p.slug,
      excerpt: p.excerpt,
      content: p.content,
      meta_title: p.meta_title?.trim() || undefined,
      meta_description: p.meta_description,
      focus_keyword: p.focus_keyword?.trim() || undefined,
      keywords: p.keywords,
      og_image: p.og_image?.trim() || undefined,
      og_image_alt: p.og_image_alt?.trim() || undefined,
      canonical_url: p.canonical_url?.trim() || undefined,
      faq: p.faq,
      key_takeaways: p.key_takeaways,
      reading_time_minutes: p.reading_time_minutes,
      cta_label: p.cta_label?.trim() || undefined,
      cta_url: p.cta_url?.trim() || undefined,
    };
  }

  // ─── Validation helpers ───────────────────────────────────────────────────
  private resolvePublishedAt(
    status: ArticleStatus | undefined,
    publishedAt: string | undefined,
    current?: Date | null,
  ): Date | undefined {
    if (publishedAt) return new Date(publishedAt);
    if (status === ArticleStatus.PUBLISHED && !current) return new Date();
    return undefined;
  }

  /** SEO gate: a published article must have a meta_description in every language. */
  private assertPublishable(
    status: ArticleStatus,
    translations: Pick<ArticleTranslation, 'language_code' | 'meta_description'>[],
  ) {
    if (status !== ArticleStatus.PUBLISHED) return;
    const missing = translations
      .filter((t) => !t.meta_description?.trim())
      .map((t) => t.language_code);
    if (missing.length) {
      throw new BadRequestException(
        `meta_description is required to publish an article (missing for: ${missing.join(', ')})`,
      );
    }
  }

  /** One query for all slug checks (no per-translation round trip). */
  private async prepareTranslations(
    manager: EntityManager,
    translations: ArticleTranslationDto[],
    articleId?: string,
  ): Promise<PreparedTranslation[]> {
    const languages = translations.map((t) => t.language_code);
    if (new Set(languages).size !== languages.length) {
      throw new BadRequestException('Duplicate language_code in translations');
    }

    const prepared: PreparedTranslation[] = translations.map((t) => {
      const plainText = stripHtml(t.content);
      if (plainText.length < 10) {
        throw new BadRequestException(
          `Content text for language "${t.language_code}" must be at least 10 characters`,
        );
      }

      const slug = generateSlug(t.slug || t.title);
      if (!slug) {
        throw new BadRequestException(`Invalid slug for language "${t.language_code}"`);
      }

      return {
        ...t,
        slug,
        // Auto-filled when the editor leaves them empty (override stays possible)
        excerpt: t.excerpt?.trim() || autoExcerpt(t.content),
        meta_description:
          t.meta_description?.trim() || autoMetaDescription(t.excerpt, t.content),
        reading_time_minutes: calculateReadingTime(t.content),
      };
    });

    const existing = await manager.find(ArticleTranslation, {
      where: prepared.map((p) => ({ language_code: p.language_code, slug: p.slug })),
      relations: ['article'],
    });
    for (const p of prepared) {
      const clash = existing.find(
        (e) =>
          e.language_code === p.language_code &&
          e.slug === p.slug &&
          e.article?.id !== articleId,
      );
      if (clash) {
        throw new ConflictException(
          `Slug "${p.slug}" already exists for language "${p.language_code}"`,
        );
      }
    }
    return prepared;
  }

  private async findCategoryOrFail(manager: EntityManager, id: string) {
    const category = await manager.findOneBy(ArticleCategory, { id });
    if (!category) throw new NotFoundException('Article category not found');
    return category;
  }

  /** Resolve geo target. State implies its country; both must be consistent. */
  private async resolveGeo(
    manager: EntityManager,
    countryId?: string | null,
    stateId?: string | null,
  ): Promise<{ country: Country | null; state: State | null }> {
    let state: State | null = null;
    let country: Country | null = null;

    if (stateId) {
      state = await manager.findOne(State, {
        where: { id: stateId },
        relations: ['country'],
      });
      if (!state) throw new NotFoundException('State not found');
      country = state.country ?? null;
      if (countryId && country && country.id !== countryId) {
        throw new BadRequestException('State does not belong to the given country');
      }
    } else if (countryId) {
      country = await manager.findOneBy(Country, { id: countryId });
      if (!country) throw new NotFoundException('Country not found');
    }
    return { country, state };
  }

  // ─── Create ───────────────────────────────────────────────────────────────
  async create(dto: CreateArticleDto, authorId?: string): Promise<ArticleResponse> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const status = dto.status ?? ArticleStatus.DRAFT;

      const category = await this.findCategoryOrFail(manager, dto.category_id);
      const geo = await this.resolveGeo(manager, dto.country_id, dto.state_id);
      const prepared = await this.prepareTranslations(manager, dto.translations);
      this.assertPublishable(status, prepared);

      const saved = await manager.save(
        manager.create(Article, {
          thumbnail: dto.thumbnail?.trim() || undefined,
          status,
          published_at: this.resolvePublishedAt(status, dto.published_at),
          is_featured: dto.is_featured ?? false,
          no_index: dto.no_index ?? false,
          category,
          country: geo.country ?? undefined,
          state: geo.state ?? undefined,
          author: authorId ? ({ id: authorId } as any) : undefined,
        }),
      );

      await manager.save(
        prepared.map((p) =>
          manager.create(ArticleTranslation, {
            ...this.pickTranslationFields(p),
            article: saved,
          }),
        ),
      );

      await queryRunner.commitTransaction();
      this.logger.debug(`Success create article: ${saved.id}`);

      const result = await this.detailQuery().where('article.id = :id', { id: saved.id }).getOne();
      return {
        message: 'Article created successfully',
        data: this.mapToDetailData(result!),
      };
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Error create article', error);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // ─── Find All (publicOnly = true for public endpoints) ────────────────────
  async findAll(query: FilterArticleDto, publicOnly: boolean): Promise<ArticleResponse> {
    const hasPagination = query?.page !== undefined || query?.limit !== undefined;
    const page = hasPagination ? Math.max(1, Number(query?.page || 1)) : 1;
    const limit = hasPagination
      ? Math.max(1, Math.min(1000, Number(query?.limit || 20)))
      : undefined;

    const qb = this.listQuery();

    if (publicOnly) {
      this.applyPublicVisibility(qb);
    } else if (query?.status) {
      qb.andWhere('article.status = :status', { status: query.status });
    }

    if (query?.category_id) {
      qb.andWhere('category.id = :category_id', { category_id: query.category_id });
    }
    if (query?.category) {
      qb.andWhere('category.slug = :category', { category: query.category });
    }
    if (query?.country_id) {
      qb.andWhere('country.id = :country_id', { country_id: query.country_id });
    }
    if (query?.state_id) {
      qb.andWhere('state.id = :state_id', { state_id: query.state_id });
    }
    if (query?.language) {
      qb.andWhere('translations.language_code = :language', { language: query.language });
    }
    if (query?.is_featured !== undefined) {
      qb.andWhere('article.is_featured = :featured', {
        featured: query.is_featured === 'true',
      });
    }
    if (query?.search) {
      qb.andWhere('(translations.title LIKE :search OR translations.excerpt LIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    // Admin sees newest created articles (including drafts) first; public sees newest published first
    if (publicOnly) {
      qb.orderBy('article.published_at', 'DESC').addOrderBy('article.created_at', 'DESC');
    } else {
      qb.orderBy('article.created_at', 'DESC');
    }

    if (hasPagination && limit !== undefined) {
      qb.skip((page - 1) * limit).take(limit);
    }

    const [articles, total] = await qb.getManyAndCount();
    const effectiveLimit = limit ?? total;

    this.logger.debug(
      `Success find all articles (page: ${page}, limit: ${effectiveLimit}, total: ${total})`,
    );

    return {
      message: 'Articles found successfully',
      data: articles.map((a) => this.mapToListData(a)),
      meta: {
        page,
        limit: effectiveLimit,
        total,
        totalPage: effectiveLimit > 0 ? Math.ceil(total / effectiveLimit) : 0,
      },
    };
  }

  // ─── Find One ─────────────────────────────────────────────────────────────
  async findOne(id: string, publicOnly: boolean, language?: string): Promise<ArticleResponse> {
    const article = await this.detailQuery().where('article.id = :id', { id }).getOne();
    if (!article || (publicOnly && !this.isPubliclyVisible(article))) {
      throw new NotFoundException('Article not found');
    }
    return {
      message: 'Article found successfully',
      data: this.mapToDetailData(article, pickTranslation(article.translations, language)),
    };
  }

  /** Single query: article + ALL translations (needed for hreflang). Safe & cacheable GET. */
  async findBySlug(slug: string, language?: string): Promise<ArticleResponse> {
    const qb = this.detailQuery();
    const sub = qb
      .subQuery()
      .select('t.article_id')
      .from('article_translations', 't')
      .where('t.slug = :slug')
      .andWhere('t.deleted_at IS NULL');
    if (language) sub.andWhere('t.language_code = :language');

    const article = await qb
      .where(`article.id IN ${sub.getQuery()}`)
      .setParameters({ slug, language })
      .getOne();

    if (!article || !this.isPubliclyVisible(article)) {
      throw new NotFoundException('Article not found');
    }

    const matched =
      article.translations.find(
        (t) => t.slug === slug && (!language || t.language_code === language),
      ) ?? pickTranslation(article.translations, language);

    return {
      message: 'Article found successfully',
      data: this.mapToDetailData(article, matched),
    };
  }

  /** Dedicated mutation endpoint for view counting (keeps GET idempotent & CDN-cacheable). */
  async incrementViews(id: string): Promise<ArticleResponse> {
    const article = await this.articleRepository.findOneBy({ id });
    if (!article || !this.isPubliclyVisible(article)) {
      throw new NotFoundException('Article not found');
    }

    await this.articleRepository.increment({ id }, 'view_count', 1);
    return {
      message: 'Article view recorded',
      data: { id, view_count: article.view_count + 1 },
    };
  }

  // ─── Sitemap (lightweight, 1 query, indexable articles only) ──────────────
  async getSitemap(): Promise<ArticleResponse> {
    const qb = this.articleRepository
      .createQueryBuilder('article')
      .select(['article.id', 'article.updated_at', 'article.published_at'])
      .leftJoin('article.translations', 'translations')
      .addSelect([
        'translations.language_code',
        'translations.slug',
        'translations.canonical_url',
        'translations.updated_at',
      ])
      .andWhere('article.no_index = false');
    this.applyPublicVisibility(qb);

    const articles = await qb.orderBy('article.published_at', 'DESC').getMany();

    const data = articles.map((a) => {
      const alternates = (a.translations || []).map((t) => ({
        hreflang: t.language_code,
        href: t.canonical_url || buildArticleUrl(t.language_code, t.slug),
      }));
      const def = alternates.find((x) => x.hreflang === 'en') || alternates[0];
      return {
        id: a.id,
        lastmod: a.updated_at,
        translations: (a.translations || []).map((t) => ({
          language_code: t.language_code,
          slug: t.slug,
          loc: t.canonical_url || buildArticleUrl(t.language_code, t.slug),
          lastmod: t.updated_at || a.updated_at,
        })),
        alternates: def ? [...alternates, { hreflang: 'x-default', href: def.href }] : alternates,
      };
    });

    return { message: 'Article sitemap generated successfully', data };
  }

  // ─── Update (explicit field picking + translation upsert) ──────────────────
  async update(id: string, dto: UpdateArticleDto): Promise<ArticleResponse> {
    if (!dto || Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided for update');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const article = await manager.findOne(Article, {
        where: { id },
        relations: ['category', 'country', 'state', 'translations'],
      });
      if (!article) throw new NotFoundException('Article not found');

      if (dto.translations !== undefined && dto.translations.length === 0) {
        throw new BadRequestException('At least one translation is required');
      }

      const finalStatus = dto.status ?? article.status;
      const prepared =
        dto.translations !== undefined
          ? await this.prepareTranslations(manager, dto.translations, id)
          : undefined;
      this.assertPublishable(finalStatus, prepared ?? article.translations);

      if (dto.category_id !== undefined) {
        if (!dto.category_id) {
          throw new BadRequestException('Category id is required');
        }
        article.category = await this.findCategoryOrFail(manager, dto.category_id);
      }

      if (dto.country_id !== undefined || dto.state_id !== undefined) {
        const geo = await this.resolveGeo(
          manager,
          dto.country_id !== undefined ? dto.country_id : article.country?.id,
          dto.state_id !== undefined ? dto.state_id : undefined,
        );
        article.country = (geo.country ?? null) as any;
        article.state = (geo.state ?? null) as any;
      }

      if (dto.thumbnail !== undefined) article.thumbnail = dto.thumbnail?.trim() || undefined;
      if (dto.status !== undefined) article.status = dto.status;
      if (dto.is_featured !== undefined) article.is_featured = dto.is_featured;
      if (dto.no_index !== undefined) article.no_index = dto.no_index;

      const resolvedPublishedAt = this.resolvePublishedAt(
        dto.status,
        dto.published_at,
        article.published_at,
      );
      if (resolvedPublishedAt !== undefined) article.published_at = resolvedPublishedAt;

      const existingTranslations = article.translations || [];
      // Translations are upserted separately; keep save() scoped to Article columns
      delete (article as Partial<Article>).translations;
      await manager.save(Article, article);

      if (prepared) {
        const existingByLang = new Map(existingTranslations.map((t) => [t.language_code, t]));
        const incomingLangs = new Set(prepared.map((p) => p.language_code));

        const toRemoveIds = existingTranslations
          .filter((t) => !incomingLangs.has(t.language_code))
          .map((t) => t.id);
        if (toRemoveIds.length) {
          await manager.softDelete(ArticleTranslation, toRemoveIds);
        }

        const toSave = prepared.map((p) => {
          const fields = this.pickTranslationFields(p);
          const existing = existingByLang.get(p.language_code);
          if (existing) {
            Object.assign(existing, fields);
            return existing;
          }
          return manager.create(ArticleTranslation, { ...fields, article: { id } as any });
        });
        await manager.save(ArticleTranslation, toSave);
      }

      await queryRunner.commitTransaction();
      this.logger.debug(`Success update article: ${id}`);

      const result = await this.detailQuery().where('article.id = :id', { id }).getOne();
      return {
        message: 'Article updated successfully',
        data: this.mapToDetailData(result!),
      };
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Error update article', error);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // ─── Delete (soft) ────────────────────────────────────────────────────────
  async remove(id: string): Promise<ArticleResponse> {
    const article = await this.articleRepository.findOneBy({ id });
    if (!article) throw new NotFoundException('Article not found');

    await this.dataSource.transaction(async (manager) => {
      await manager.softDelete(ArticleTranslation, { article: { id } });
      await manager.softDelete(Article, { id });
    });

    this.logger.debug(`Success delete article: ${id}`);
    return { message: 'Article deleted successfully' };
  }
}
