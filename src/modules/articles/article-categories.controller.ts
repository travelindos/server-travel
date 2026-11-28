import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { WebResponse } from '../../types/response/response.type';
import { ArticleCategoriesService } from './article-categories.service';
import {
  CreateArticleCategoryDto,
  UpdateArticleCategoryDto,
} from './dto/article.dto';

const PRIVATE_CACHE = 'private, no-store';

@Controller('article-categories')
export class ArticleCategoriesController {
  constructor(private readonly categoriesService: ArticleCategoriesService) {}

  // ─── Protected CRUD & Management (permission-guarded) ─────────────────────
  @Permissions('article-categories:create')
  @Post()
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateArticleCategoryDto): Promise<WebResponse> {
    const result = await this.categoriesService.create(dto);
    return { message: result.message, data: result.data };
  }

  @Permissions('article-categories:read')
  @Get('manage')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async findAllManage(): Promise<WebResponse> {
    const result = await this.categoriesService.findAll(false);
    return { message: result.message, data: result.data };
  }

  @Permissions('article-categories:read')
  @Get('manage/:id')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async findOneManage(@Param('id') id: string): Promise<WebResponse> {
    const result = await this.categoriesService.findOne(id, false);
    return { message: result.message, data: result.data };
  }

  @Permissions('article-categories:update')
  @Put(':id')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateArticleCategoryDto,
  ): Promise<WebResponse> {
    const result = await this.categoriesService.update(id, dto);
    return { message: result.message, data: result.data };
  }

  @Permissions('article-categories:delete')
  @Delete(':id')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string): Promise<WebResponse> {
    const result = await this.categoriesService.remove(id);
    return { message: result.message };
  }

  // ─── Public (active only) ─────────────────────────────────────────────────
  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  async findAll(): Promise<WebResponse> {
    const result = await this.categoriesService.findAll(true);
    return { message: result.message, data: result.data };
  }

  @Public()
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async findOne(@Param('id') id: string): Promise<WebResponse> {
    const result = await this.categoriesService.findOne(id, true);
    return { message: result.message, data: result.data };
  }
}
