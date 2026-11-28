import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { ArticleCategoriesService } from './article-categories.service';
import { ArticleCategory } from './entities/article-category.entity';
import { Article } from './entities/article.entity';

describe('ArticleCategoriesService Unit Tests', () => {
  let service: ArticleCategoriesService;
  let categoryRepo: any;
  let articleRepo: any;

  beforeEach(async () => {
    categoryRepo = {
      findOneBy: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((data) => ({ id: 'cat_1', ...data })),
      save: jest.fn((data) => Promise.resolve(data)),
      softRemove: jest.fn().mockResolvedValue(undefined),
    };

    articleRepo = {
      count: jest.fn().mockResolvedValue(0),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArticleCategoriesService,
        { provide: WINSTON_MODULE_NEST_PROVIDER, useValue: { debug: jest.fn() } },
        { provide: getRepositoryToken(ArticleCategory), useValue: categoryRepo },
        { provide: getRepositoryToken(Article), useValue: articleRepo },
      ],
    }).compile();

    service = module.get<ArticleCategoriesService>(ArticleCategoriesService);
  });

  it('should create a category with auto-generated slug', async () => {
    categoryRepo.findOneBy.mockResolvedValue(null);

    const res = await service.create({ name: 'Tips Wisata' });
    expect(res.data.slug).toBe('tips-wisata');
    expect(res.data.is_active).toBe(true);
  });

  it('should reject duplicate category name with ConflictException', async () => {
    categoryRepo.findOneBy.mockResolvedValueOnce({ id: 'cat_other', name: 'Tips Wisata' });

    await expect(service.create({ name: 'Tips Wisata' })).rejects.toThrow(ConflictException);
  });

  it('should hide inactive categories on public findOne', async () => {
    categoryRepo.findOneBy.mockResolvedValue({
      id: 'cat_1',
      name: 'Hidden',
      slug: 'hidden',
      is_active: false,
    });

    await expect(service.findOne('cat_1', true)).rejects.toThrow(NotFoundException);
    const adminRes = await service.findOne('cat_1', false);
    expect(adminRes.data.id).toBe('cat_1');
  });

  it('should reject empty update payload', async () => {
    await expect(service.update('cat_1', {})).rejects.toThrow(BadRequestException);
  });

  it('should prevent deleting category still used by articles', async () => {
    categoryRepo.findOneBy.mockResolvedValue({ id: 'cat_1', name: 'Tips' });
    articleRepo.count.mockResolvedValue(2);

    await expect(service.remove('cat_1')).rejects.toThrow(ConflictException);
    expect(categoryRepo.softRemove).not.toHaveBeenCalled();
  });

  it('should soft-remove unused category', async () => {
    const cat = { id: 'cat_1', name: 'Tips' };
    categoryRepo.findOneBy.mockResolvedValue(cat);
    articleRepo.count.mockResolvedValue(0);

    const res = await service.remove('cat_1');
    expect(categoryRepo.softRemove).toHaveBeenCalledWith(cat);
    expect(res.message).toBe('Article category deleted successfully');
  });
});
