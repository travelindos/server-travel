import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { DataSource } from 'typeorm';
import { Country } from '../locations/entities/country.entity';
import { State } from '../locations/entities/state.entity';
import { ArticlesService, generateSlug } from './articles.service';
import { ArticleCategory } from './entities/article-category.entity';
import { ArticleTranslation } from './entities/article-translation.entity';
import { Article, ArticleStatus } from './entities/article.entity';

describe('ArticlesService Unit Tests', () => {
  let service: ArticlesService;
  let articleRepo: any;
  let mockManager: any;
  let mockQueryRunner: any;
  let qbMock: any;
  let logger: any;

  const createQbMock = () => {
    const qb: any = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      setParameters: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      getOne: jest.fn().mockResolvedValue(null),
      getMany: jest.fn().mockResolvedValue([]),
      subQuery: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getQuery: jest.fn().mockReturnValue('(SELECT t.article_id FROM article_translations t)'),
      })),
    };
    return qb;
  };

  beforeEach(async () => {
    qbMock = createQbMock();

    articleRepo = {
      createQueryBuilder: jest.fn(() => qbMock),
      findOneBy: jest.fn(),
      increment: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    mockManager = {
      findOneBy: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((_entity, data) => ({ ...data })),
      save: jest.fn((entityOrArr, maybeArr) => {
        if (maybeArr !== undefined) return Promise.resolve(maybeArr);
        if (Array.isArray(entityOrArr)) return Promise.resolve(entityOrArr);
        return Promise.resolve({ id: entityOrArr.id || 'art_123', ...entityOrArr });
      }),
      softDelete: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    mockQueryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager: mockManager,
    };

    const dataSourceMock = {
      createQueryRunner: jest.fn(() => mockQueryRunner),
      transaction: jest.fn((cb) => cb(mockManager)),
    };

    logger = {
      debug: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArticlesService,
        { provide: WINSTON_MODULE_NEST_PROVIDER, useValue: logger },
        { provide: getRepositoryToken(Article), useValue: articleRepo },
        { provide: DataSource, useValue: dataSourceMock },
      ],
    }).compile();

    service = module.get<ArticlesService>(ArticlesService);
  });

  describe('generateSlug', () => {
    it('should strip Turkish and accented diacritics properly', () => {
      expect(generateSlug('Çeşme & Kapadokya Turu — En İyi Rehber!')).toBe(
        'cesme-kapadokya-turu-en-iyi-rehber',
      );
    });
  });

  describe('create()', () => {
    it('should create draft article with auto-generated slug, excerpt, meta_description, and reading_time', async () => {
      const createdDetail = {
        id: 'art_123',
        status: ArticleStatus.DRAFT,
        is_featured: false,
        no_index: false,
        view_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
        translations: [
          {
            id: 'tr_1',
            language_code: 'id',
            title: 'Panduan Wisata Istanbul',
            slug: 'panduan-wisata-istanbul',
            excerpt: 'Istanbul adalah kota yang memadukan sejarah Eropa dan Asia.',
            content: '<p>Istanbul adalah kota yang memadukan sejarah Eropa dan Asia.</p>',
            meta_description: 'Istanbul adalah kota yang memadukan sejarah Eropa dan Asia.',
            reading_time_minutes: 1,
          },
        ],
      };
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1', name: 'Travel Guide', slug: 'travel-guide' });
      qbMock.getOne.mockResolvedValue(createdDetail);

      const res = await service.create(
        {
          category_id: 'cat_1',
          translations: [
            {
              language_code: 'id',
              title: 'Panduan Wisata Istanbul',
              content: '<p>Istanbul adalah kota yang memadukan sejarah Eropa dan Asia.</p>',
            },
          ],
        },
        'user_1',
      );

      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
      expect(res.message).toBe('Article created successfully');
      expect(res.data.translations[0].slug).toBe('panduan-wisata-istanbul');
      expect(res.data.seo).toBeDefined();
      expect(res.data.seo.canonical).toBe(
        'https://pacifictravelindo.com/id/articles/panduan-wisata-istanbul',
      );
    });

    it('should strip mass-assignment fields (id, view_count, deleted_at) from payload', async () => {
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1', name: 'Travel Guide', slug: 'travel-guide' });
      qbMock.getOne.mockResolvedValue({
        id: 'art_123',
        status: ArticleStatus.DRAFT,
        is_featured: false,
        no_index: false,
        view_count: 0,
        translations: [
          {
            id: 'tr_1',
            language_code: 'en',
            title: 'Safe Article',
            slug: 'safe-article',
            content: '<p>This content is completely safe and valid.</p>',
            reading_time_minutes: 1,
          },
        ],
      });

      await service.create(
        {
          id: 'hacked_id',
          category_id: 'cat_1',
          view_count: 99999,
          deleted_at: new Date(),
          translations: [
            {
              id: 'hacked_tr_id',
              language_code: 'en',
              title: 'Safe Article',
              content: '<p>This content is completely safe and valid.</p>',
            } as any,
          ],
        } as any,
        'user_1',
      );

      const articleCreateCall = mockManager.create.mock.calls.find(
        (c: any) => c[0] === Article,
      )[1];
      expect(articleCreateCall.id).toBeUndefined();
      expect(articleCreateCall.view_count).toBeUndefined();
      expect(articleCreateCall.deleted_at).toBeUndefined();

      const transCreateCall = mockManager.create.mock.calls.find(
        (c: any) => c[0] === ArticleTranslation,
      )[1];
      expect(transCreateCall.id).toBeUndefined();
    });

    it('should reject duplicate language_code in translations', async () => {
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1' });
      await expect(
        service.create({
          category_id: 'cat_1',
          translations: [
            { language_code: 'id', title: 'Judul Satu', content: '<p>Konten pertama cukup panjang</p>' },
            { language_code: 'id', title: 'Judul Dua', content: '<p>Konten kedua cukup panjang</p>' },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should reject empty HTML content (< 10 chars plain text)', async () => {
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1' });
      await expect(
        service.create({
          category_id: 'cat_1',
          translations: [{ language_code: 'id', title: 'Judul Valid', content: '<p><br></p>' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when slug already exists for the same language', async () => {
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1' });
      mockManager.find.mockResolvedValue([
        {
          language_code: 'id',
          slug: 'wisata-turki',
          article: { id: 'other_art' },
        },
      ]);

      await expect(
        service.create({
          category_id: 'cat_1',
          translations: [
            {
              language_code: 'id',
              title: 'Wisata Turki',
              content: '<p>Konten wisata turki yang lengkap sekali</p>',
            },
          ],
        }),
      ).rejects.toThrow(ConflictException);
      expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('should validate geo consistency when state does not belong to country', async () => {
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1' });
      mockManager.findOne.mockResolvedValue({
        id: 'state_1',
        name: 'Istanbul',
        country: { id: 'country_tr' },
      });

      await expect(
        service.create({
          category_id: 'cat_1',
          country_id: 'country_id',
          state_id: 'state_1',
          translations: [
            {
              language_code: 'id',
              title: 'Artikel Geo',
              content: '<p>Konten artikel geo targeting lengkap</p>',
            },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should resolve country automatically from state when only state_id is passed', async () => {
      mockManager.findOneBy.mockResolvedValue({ id: 'cat_1' });
      const country = { id: 'country_tr', name: 'Turkey', iso: 'TR' };
      const state = { id: 'state_ist', name: 'Istanbul', country };
      mockManager.findOne.mockResolvedValue(state);
      qbMock.getOne.mockResolvedValue({
        id: 'art_123',
        status: ArticleStatus.PUBLISHED,
        country,
        state,
        translations: [
          {
            id: 'tr_1',
            language_code: 'en',
            title: 'Istanbul Guide',
            slug: 'istanbul-guide',
            content: '<p>Complete travel guide to Istanbul.</p>',
            meta_description: 'Complete travel guide to Istanbul.',
            reading_time_minutes: 1,
          },
        ],
      });

      const res = await service.create({
        category_id: 'cat_1',
        state_id: 'state_ist',
        status: ArticleStatus.PUBLISHED,
        translations: [
          {
            language_code: 'en',
            title: 'Istanbul Guide',
            content: '<p>Complete travel guide to Istanbul.</p>',
          },
        ],
      });

      expect(res.data.country_id).toBe('country_tr');
      expect(res.data.seo.json_ld[0].contentLocation['@type']).toBe('Place');
    });

    it('should throw NotFoundException if category_id does not exist', async () => {
      mockManager.findOneBy.mockResolvedValueOnce(null);

      await expect(
        service.create({
          category_id: 'missing_cat',
          translations: [
            {
              language_code: 'id',
              title: 'Artikel Test',
              content: '<p>Isi artikel minimal sepuluh karakter</p>',
            },
          ],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll() & findBySlug() & incrementViews()', () => {
    it('should return all articles without hardcoded limit when page and limit are omitted', async () => {
      qbMock.getManyAndCount.mockResolvedValue([[], 0]);

      const res = await service.findAll({}, false);

      expect(qbMock.skip).not.toHaveBeenCalled();
      expect(qbMock.take).not.toHaveBeenCalled();
      expect(qbMock.orderBy).toHaveBeenCalledWith('article.created_at', 'DESC');
      expect(res.meta).toEqual({ page: 1, limit: 0, total: 0, totalPage: 0 });
    });

    it('should enforce published visibility and apply pagination when page/limit are provided', async () => {
      qbMock.getManyAndCount.mockResolvedValue([[], 25]);

      const res = await service.findAll({ page: 2, limit: 10, language: 'id' }, true);

      expect(qbMock.andWhere).toHaveBeenCalledWith('article.status = :published', {
        published: ArticleStatus.PUBLISHED,
      });
      expect(qbMock.andWhere).toHaveBeenCalledWith('translations.language_code = :language', {
        language: 'id',
      });
      expect(qbMock.skip).toHaveBeenCalledWith(10);
      expect(qbMock.take).toHaveBeenCalledWith(10);
      expect(res.meta).toEqual({ page: 2, limit: 10, total: 25, totalPage: 3 });
    });

    it('should throw NotFoundException on public findBySlug when article is still DRAFT', async () => {
      qbMock.getOne.mockResolvedValue({
        id: 'art_draft',
        status: ArticleStatus.DRAFT,
        translations: [{ language_code: 'id', slug: 'draft-slug', title: 'Draft', content: '...' }],
      });

      await expect(service.findBySlug('draft-slug', 'id')).rejects.toThrow(NotFoundException);
    });

    it('should return article with SEO & GEO JSON-LD (incl. FAQPage) without mutating view_count', async () => {
      qbMock.getOne.mockResolvedValue({
        id: 'art_pub',
        status: ArticleStatus.PUBLISHED,
        published_at: new Date('2025-01-01T00:00:00Z'),
        view_count: 5,
        translations: [
          {
            id: 'tr_id',
            language_code: 'id',
            title: 'Sewa Motor Bali',
            slug: 'sewa-motor-bali',
            content: '<p>Panduan lengkap sewa motor di Bali.</p>',
            meta_description: 'Panduan lengkap sewa motor di Bali.',
            faq: [{ question: 'Butuh SIM?', answer: 'Ya, SIM C aktif.' }],
            reading_time_minutes: 1,
          },
          {
            id: 'tr_en',
            language_code: 'en',
            title: 'Bali Motor Rental',
            slug: 'bali-motor-rental',
            content: '<p>Complete guide to renting a motorbike in Bali.</p>',
            meta_description: 'Complete guide to renting a motorbike in Bali.',
            reading_time_minutes: 1,
          },
        ],
      });

      const res = await service.findBySlug('sewa-motor-bali', 'id');

      expect(articleRepo.increment).not.toHaveBeenCalled();
      expect(res.data.seo.alternates).toHaveLength(3); // id, en, x-default
      expect(res.data.seo.json_ld.some((b: any) => b['@type'] === 'FAQPage')).toBe(true);
    });

    it('should increment views atomically on incrementViews()', async () => {
      articleRepo.findOneBy.mockResolvedValue({
        id: 'art_pub',
        status: ArticleStatus.PUBLISHED,
        published_at: new Date('2025-01-01T00:00:00Z'),
        view_count: 5,
      });

      const res = await service.incrementViews('art_pub');
      expect(articleRepo.increment).toHaveBeenCalledWith({ id: 'art_pub' }, 'view_count', 1);
      expect(res.data.view_count).toBe(6);
    });
  });

  describe('update()', () => {
    it('should reject empty update body', async () => {
      await expect(service.update('art_1', {})).rejects.toThrow(BadRequestException);
    });

    it('should upsert translations preserving existing IDs and soft-deleting removed languages', async () => {
      const existingIdTrans = {
        id: 'tr_id_keep',
        language_code: 'id',
        title: 'Judul Lama',
        slug: 'judul-lama',
        content: '<p>Konten lama yang cukup panjang</p>',
        meta_description: 'Meta lama',
      };
      const existingTrTrans = {
        id: 'tr_tr_remove',
        language_code: 'tr',
        title: 'Eski Baslik',
        slug: 'eski-baslik',
        content: '<p>Eski icerik yeterince uzun</p>',
        meta_description: 'Eski meta',
      };

      mockManager.findOne.mockResolvedValue({
        id: 'art_1',
        status: ArticleStatus.DRAFT,
        translations: [existingIdTrans, existingTrTrans],
      });
      qbMock.getOne.mockResolvedValue({
        id: 'art_1',
        status: ArticleStatus.DRAFT,
        translations: [existingIdTrans],
      });

      await service.update('art_1', {
        translations: [
          {
            language_code: 'id',
            title: 'Judul Baru',
            content: '<p>Konten baru yang diperbarui lengkap</p>',
          },
          {
            language_code: 'en',
            title: 'New English Title',
            content: '<p>New English article content here</p>',
          },
        ],
      });

      expect(mockManager.softDelete).toHaveBeenCalledWith(ArticleTranslation, ['tr_tr_remove']);

      const savedTranslations = mockManager.save.mock.calls.find(
        (c: any) => c[0] === ArticleTranslation,
      )[1];
      expect(savedTranslations).toHaveLength(2);
      expect(savedTranslations[0].id).toBe('tr_id_keep');
      expect(savedTranslations[0].title).toBe('Judul Baru');
      expect(savedTranslations[1].language_code).toBe('en');
    });
  });

  describe('remove()', () => {
    it('should throw NotFoundException if article does not exist', async () => {
      articleRepo.findOneBy.mockResolvedValue(null);
      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });

    it('should soft-delete article and its translations inside a transaction', async () => {
      articleRepo.findOneBy.mockResolvedValue({ id: 'art_1' });

      const res = await service.remove('art_1');

      expect(mockManager.softDelete).toHaveBeenCalledWith(ArticleTranslation, {
        article: { id: 'art_1' },
      });
      expect(mockManager.softDelete).toHaveBeenCalledWith(Article, { id: 'art_1' });
      expect(res.message).toBe('Article deleted successfully');
    });
  });
});
