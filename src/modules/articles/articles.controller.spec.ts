import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ArticlesController } from './articles.controller';
import { ArticlesService } from './articles.service';
import { CreateArticleDto, UpdateArticleDto } from './dto/article.dto';
import { ArticleStatus } from './entities/article.entity';

describe('ArticlesController & DTO Validation Tests', () => {
  let controller: ArticlesController;
  let service: any;
  const pipe = new ValidationPipe({ transform: true });

  beforeEach(async () => {
    service = {
      findAll: jest.fn().mockResolvedValue({ message: 'ok', data: [], meta: {} }),
      getSitemap: jest.fn().mockResolvedValue({ message: 'ok', data: [] }),
      findBySlug: jest.fn().mockResolvedValue({ message: 'ok', data: {} }),
      findOne: jest.fn().mockResolvedValue({ message: 'ok', data: {} }),
      incrementViews: jest.fn().mockResolvedValue({ message: 'ok', data: { view_count: 1 } }),
      create: jest.fn().mockResolvedValue({ message: 'created', data: { id: 'art_1' } }),
      update: jest.fn().mockResolvedValue({ message: 'updated', data: { id: 'art_1' } }),
      remove: jest.fn().mockResolvedValue({ message: 'deleted' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ArticlesController],
      providers: [{ provide: ArticlesService, useValue: service }],
    }).compile();

    controller = module.get<ArticlesController>(ArticlesController);
  });

  describe('Controller delegation', () => {
    it('public findAll should pass publicOnly=true and findAllManage should pass publicOnly=false', async () => {
      await controller.findAll({});
      expect(service.findAll).toHaveBeenCalledWith({}, true);

      await controller.findAllManage({ status: ArticleStatus.DRAFT });
      expect(service.findAll).toHaveBeenCalledWith({ status: ArticleStatus.DRAFT }, false);
    });

    it('create should forward author id from CurrentUser', async () => {
      await controller.create(
        {
          category_id: 'cat_1',
          translations: [
            { language_code: 'id', title: 'Judul Artikel', content: '<p>Isi artikel valid</p>' },
          ],
        },
        { id: 'user_admin_1' },
      );
      expect(service.create).toHaveBeenCalledWith(expect.any(Object), 'user_admin_1');
    });

    it('public recordView should delegate to incrementViews', async () => {
      await controller.recordView('art_1');
      expect(service.incrementViews).toHaveBeenCalledWith('art_1');
    });
  });

  describe('Strict DTO Validation (ValidationPipe)', () => {
    it('should reject create without translations', async () => {
      await expect(
        pipe.transform({}, { type: 'body', metatype: CreateArticleDto }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject create when category_id is null or missing', async () => {
      await expect(
        pipe.transform(
          {
            category_id: null,
            translations: [
              { language_code: 'id', title: 'Judul Valid', content: '<p>Konten artikel valid lebih dari 10 karakter</p>' },
            ],
          },
          { type: 'body', metatype: CreateArticleDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject unsupported language_code', async () => {
      await expect(
        pipe.transform(
          {
            category_id: 'cat_1',
            translations: [
              { language_code: 'fr', title: 'Titre Valide', content: '<p>Contenu assez long</p>' },
            ],
          },
          { type: 'body', metatype: CreateArticleDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject meta_title > 60 chars or meta_description > 160 chars', async () => {
      await expect(
        pipe.transform(
          {
            category_id: 'cat_1',
            translations: [
              {
                language_code: 'id',
                title: 'Judul Valid',
                content: '<p>Konten artikel valid lebih dari 10 karakter</p>',
                meta_title: 'A'.repeat(61),
              },
            ],
          },
          { type: 'body', metatype: CreateArticleDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          {
            category_id: 'cat_1',
            translations: [
              {
                language_code: 'id',
                title: 'Judul Valid',
                content: '<p>Konten artikel valid lebih dari 10 karakter</p>',
                meta_description: 'B'.repeat(161),
              },
            ],
          },
          { type: 'body', metatype: CreateArticleDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject unsafe javascript: cta_url', async () => {
      await expect(
        pipe.transform(
          {
            category_id: 'cat_1',
            translations: [
              {
                language_code: 'id',
                title: 'Judul Valid',
                content: '<p>Konten artikel valid lebih dari 10 karakter</p>',
                cta_url: 'javascript:alert(1)',
              },
            ],
          },
          { type: 'body', metatype: CreateArticleDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject empty string category_id on create/update', async () => {
      await expect(
        pipe.transform(
          { category_id: '' },
          { type: 'body', metatype: UpdateArticleDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should accept valid partial update (e.g. status only)', async () => {
      const transformed = await pipe.transform(
        { status: ArticleStatus.PUBLISHED },
        { type: 'body', metatype: UpdateArticleDto },
      );
      expect(transformed.status).toBe(ArticleStatus.PUBLISHED);
    });
  });
});
