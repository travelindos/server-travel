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
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { WebResponse } from '../../types/response/response.type';
import { ArticlesService } from './articles.service';
import {
  CreateArticleDto,
  FilterArticleDto,
  UpdateArticleDto,
} from './dto/article.dto';

const PUBLIC_CACHE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=600';
const PRIVATE_CACHE = 'private, no-store';

@Controller('articles')
export class ArticlesController {
  constructor(private readonly articlesService: ArticlesService) {}

  // ─── Protected CRUD & Management (permission-guarded) ─────────────────────
  @Permissions('articles:create')
  @Post()
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateArticleDto,
    @CurrentUser() user: any,
  ): Promise<WebResponse> {
    const result = await this.articlesService.create(dto, user?.id);
    return { message: result.message, data: result.data };
  }

  @Permissions('articles:read')
  @Get('manage')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async findAllManage(@Query() query: FilterArticleDto): Promise<WebResponse> {
    const result = await this.articlesService.findAll(query, false);
    return { message: result.message, data: result.data, meta: result.meta };
  }

  @Permissions('articles:read')
  @Get('manage/:id')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async findOneManage(@Param('id') id: string): Promise<WebResponse> {
    const result = await this.articlesService.findOne(id, false);
    return { message: result.message, data: result.data };
  }

  @Permissions('articles:update')
  @Put(':id')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateArticleDto,
  ): Promise<WebResponse> {
    const result = await this.articlesService.update(id, dto);
    return { message: result.message, data: result.data };
  }

  @Permissions('articles:delete')
  @Delete(':id')
  @Header('Cache-Control', PRIVATE_CACHE)
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string): Promise<WebResponse> {
    const result = await this.articlesService.remove(id);
    return { message: result.message };
  }

  // ─── Public (published only) ──────────────────────────────────────────────
  @Public()
  @Get()
  @Header('Cache-Control', PUBLIC_CACHE)
  @HttpCode(HttpStatus.OK)
  async findAll(@Query() query: FilterArticleDto): Promise<WebResponse> {
    const result = await this.articlesService.findAll(query, true);
    return { message: result.message, data: result.data, meta: result.meta };
  }

  // Data source for sitemap.xml in traveler-site (must stay above :id)
  @Public()
  @Get('sitemap')
  @Header('Cache-Control', PUBLIC_CACHE)
  @HttpCode(HttpStatus.OK)
  async sitemap(): Promise<WebResponse> {
    const result = await this.articlesService.getSitemap();
    return { message: result.message, data: result.data };
  }

  @Public()
  @Get('slug/:slug')
  @Header('Cache-Control', PUBLIC_CACHE)
  @HttpCode(HttpStatus.OK)
  async findBySlug(
    @Param('slug') slug: string,
    @Query('language') language?: string,
  ): Promise<WebResponse> {
    const result = await this.articlesService.findBySlug(slug, language);
    return { message: result.message, data: result.data };
  }

  @Public()
  @Get(':id')
  @Header('Cache-Control', PUBLIC_CACHE)
  @HttpCode(HttpStatus.OK)
  async findOne(
    @Param('id') id: string,
    @Query('language') language?: string,
  ): Promise<WebResponse> {
    const result = await this.articlesService.findOne(id, true, language);
    return { message: result.message, data: result.data };
  }

  // Separate mutation endpoint so GET /articles/slug/:slug stays safe & CDN-cacheable
  @Public()
  @Post(':id/views')
  @HttpCode(HttpStatus.OK)
  async recordView(@Param('id') id: string): Promise<WebResponse> {
    const result = await this.articlesService.incrementViews(id);
    return { message: result.message, data: result.data };
  }
}
