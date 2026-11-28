import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { Repository } from 'typeorm';
import { Logger } from 'winston';
import { ArticleCategoryResponse } from '../../types/response/article.type';
import {
  CreateArticleCategoryDto,
  UpdateArticleCategoryDto,
} from './dto/article.dto';
import { ArticleCategory } from './entities/article-category.entity';
import { Article } from './entities/article.entity';
import { generateSlug } from './articles.service';

@Injectable()
export class ArticleCategoriesService {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER) private readonly logger: Logger,
    @InjectRepository(ArticleCategory)
    private readonly categoryRepository: Repository<ArticleCategory>,
    @InjectRepository(Article)
    private readonly articleRepository: Repository<Article>,
  ) {}

  private map(c: ArticleCategory) {
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      is_active: c.is_active,
      order_index: c.order_index,
      created_at: c.created_at,
      updated_at: c.updated_at,
    };
  }

  private async assertUnique(name: string, slug: string, excludeId?: string) {
    const byName = await this.categoryRepository.findOneBy({ name });
    if (byName && byName.id !== excludeId) {
      throw new ConflictException(`Category name "${name}" already exists`);
    }
    const bySlug = await this.categoryRepository.findOneBy({ slug });
    if (bySlug && bySlug.id !== excludeId) {
      throw new ConflictException(`Category slug "${slug}" already exists`);
    }
  }

  async create(dto: CreateArticleCategoryDto): Promise<ArticleCategoryResponse> {
    const name = dto.name.trim();
    const slug = generateSlug(dto.slug || name);
    if (!slug) throw new BadRequestException('Invalid category slug');

    await this.assertUnique(name, slug);

    const saved = await this.categoryRepository.save(
      this.categoryRepository.create({
        name,
        slug,
        is_active: dto.is_active ?? true,
        order_index: dto.order_index ?? 0,
      }),
    );
    this.logger.debug(`Success create article category: ${saved.id}`);
    return { message: 'Article category created successfully', data: this.map(saved) };
  }

  async findAll(publicOnly: boolean): Promise<ArticleCategoryResponse> {
    const categories = await this.categoryRepository.find({
      where: publicOnly ? { is_active: true } : {},
      order: { order_index: 'ASC', name: 'ASC' },
    });
    return {
      message: 'Article categories found successfully',
      data: categories.map((c) => this.map(c)),
    };
  }

  async findOne(id: string, publicOnly = false): Promise<ArticleCategoryResponse> {
    const category = await this.categoryRepository.findOneBy({ id });
    if (!category || (publicOnly && !category.is_active)) {
      throw new NotFoundException('Article category not found');
    }
    return { message: 'Article category found successfully', data: this.map(category) };
  }

  async update(id: string, dto: UpdateArticleCategoryDto): Promise<ArticleCategoryResponse> {
    if (!dto || Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided for update');
    }

    const category = await this.categoryRepository.findOneBy({ id });
    if (!category) throw new NotFoundException('Article category not found');

    const name = dto.name !== undefined ? dto.name.trim() : category.name;
    const slug = dto.slug
      ? generateSlug(dto.slug)
      : dto.name !== undefined
        ? generateSlug(name)
        : category.slug;
    if (!slug) throw new BadRequestException('Invalid category slug');

    await this.assertUnique(name, slug, id);

    category.name = name;
    category.slug = slug;
    if (dto.is_active !== undefined) category.is_active = dto.is_active;
    if (dto.order_index !== undefined) category.order_index = dto.order_index;

    const saved = await this.categoryRepository.save(category);
    this.logger.debug(`Success update article category: ${id}`);
    return { message: 'Article category updated successfully', data: this.map(saved) };
  }

  async remove(id: string): Promise<ArticleCategoryResponse> {
    const category = await this.categoryRepository.findOneBy({ id });
    if (!category) throw new NotFoundException('Article category not found');

    const used = await this.articleRepository.count({
      where: { category: { id } },
    });
    if (used > 0) {
      throw new ConflictException(
        `Category is still used by ${used} article(s). Reassign them first.`,
      );
    }

    await this.categoryRepository.softRemove(category);
    this.logger.debug(`Success delete article category: ${id}`);
    return { message: 'Article category deleted successfully' };
  }
}
