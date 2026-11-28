import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ArticleStatus } from '../entities/article.entity';

export const ARTICLE_LANGUAGES = ['id', 'en', 'tr'];

export class ArticleFaqItemDto {
  @IsNotEmpty({ message: 'FAQ question is required' })
  @IsString({ message: 'FAQ question must be a string' })
  @MaxLength(300, { message: 'FAQ question must be at most 300 characters' })
  question: string;

  @IsNotEmpty({ message: 'FAQ answer is required' })
  @IsString({ message: 'FAQ answer must be a string' })
  answer: string;
}

export class ArticleTranslationDto {
  @IsIn(ARTICLE_LANGUAGES, { message: 'Language code must be one of: id, en, tr' })
  language_code: string;

  @IsNotEmpty({ message: 'Title is required' })
  @IsString({ message: 'Title must be a string' })
  @MinLength(3, { message: 'Title must be at least 3 characters' })
  @MaxLength(255, { message: 'Title must be at most 255 characters' })
  title: string;

  @IsOptional()
  @IsString({ message: 'Slug must be a string' })
  @MaxLength(255, { message: 'Slug must be at most 255 characters' })
  slug?: string;

  @IsOptional()
  @IsString({ message: 'Excerpt must be a string' })
  @MaxLength(500, { message: 'Excerpt must be at most 500 characters' })
  excerpt?: string;

  @IsNotEmpty({ message: 'Content is required' })
  @IsString({ message: 'Content must be a string' })
  @MinLength(10, { message: 'Content must be at least 10 characters' })
  content: string;

  // ─── SEO ──────────────────────────────────────────────────────────────────
  @IsOptional()
  @IsString({ message: 'Meta title must be a string' })
  @MaxLength(60, { message: 'Meta title must be at most 60 characters' })
  meta_title?: string;

  @IsOptional()
  @IsString({ message: 'Meta description must be a string' })
  @MaxLength(160, { message: 'Meta description must be at most 160 characters' })
  meta_description?: string;

  @IsOptional()
  @IsString({ message: 'Focus keyword must be a string' })
  @MaxLength(100, { message: 'Focus keyword must be at most 100 characters' })
  focus_keyword?: string;

  @IsOptional()
  @IsArray({ message: 'Keywords must be an array' })
  @ArrayMaxSize(15, { message: 'Keywords must contain at most 15 items' })
  @IsString({ each: true, message: 'Each keyword must be a string' })
  keywords?: string[];

  @IsOptional()
  @IsString({ message: 'OG image must be a string' })
  @MaxLength(500, { message: 'OG image must be at most 500 characters' })
  og_image?: string;

  @IsOptional()
  @IsString({ message: 'OG image alt must be a string' })
  @MaxLength(125, { message: 'OG image alt must be at most 125 characters' })
  og_image_alt?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'Canonical url must be a valid absolute URL' })
  @MaxLength(500, { message: 'Canonical url must be at most 500 characters' })
  canonical_url?: string;

  // ─── GEO ──────────────────────────────────────────────────────────────────
  @IsOptional()
  @IsArray({ message: 'FAQ must be an array' })
  @ArrayMaxSize(20, { message: 'FAQ must contain at most 20 items' })
  @ValidateNested({ each: true })
  @Type(() => ArticleFaqItemDto)
  faq?: ArticleFaqItemDto[];

  @IsOptional()
  @IsArray({ message: 'Key takeaways must be an array' })
  @ArrayMaxSize(10, { message: 'Key takeaways must contain at most 10 items' })
  @IsString({ each: true, message: 'Each key takeaway must be a string' })
  key_takeaways?: string[];

  // ─── CTA ──────────────────────────────────────────────────────────────────
  @IsOptional()
  @IsString({ message: 'CTA label must be a string' })
  @MaxLength(100, { message: 'CTA label must be at most 100 characters' })
  cta_label?: string;

  @IsOptional()
  @Matches(/^(\/|https?:\/\/)/, {
    message: 'CTA url must start with "/" (relative path) or "http(s)://"',
  })
  @MaxLength(500, { message: 'CTA url must be at most 500 characters' })
  cta_url?: string;
}

export class CreateArticleDto {
  @IsNotEmpty({ message: 'Category id is required' })
  @IsString({ message: 'Category id must be a string' })
  category_id: string;

  @ValidateIf((o) => o.country_id !== undefined && o.country_id !== null)
  @IsString({ message: 'Country id must be a string' })
  @IsNotEmpty({ message: 'Country id cannot be empty string' })
  country_id?: string | null;

  @ValidateIf((o) => o.state_id !== undefined && o.state_id !== null)
  @IsString({ message: 'State id must be a string' })
  @IsNotEmpty({ message: 'State id cannot be empty string' })
  state_id?: string | null;

  @IsOptional()
  @IsString({ message: 'Thumbnail must be a string' })
  @MaxLength(500, { message: 'Thumbnail must be at most 500 characters' })
  thumbnail?: string;

  @IsOptional()
  @IsEnum(ArticleStatus, { message: 'Status must be draft, published, or archived' })
  status?: ArticleStatus;

  @IsOptional()
  @IsDateString({}, { message: 'Published at must be a valid ISO date' })
  published_at?: string;

  @IsOptional()
  @IsBoolean({ message: 'is_featured must be a boolean' })
  is_featured?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'no_index must be a boolean' })
  no_index?: boolean;

  @IsArray({ message: 'Translations must be an array' })
  @ArrayMinSize(1, { message: 'At least one translation is required' })
  @ArrayMaxSize(ARTICLE_LANGUAGES.length, {
    message: `Translations can have at most ${ARTICLE_LANGUAGES.length} languages`,
  })
  @ValidateNested({ each: true })
  @Type(() => ArticleTranslationDto)
  translations: ArticleTranslationDto[];
}

export class UpdateArticleDto extends PartialType(CreateArticleDto) {}

export class FilterArticleDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  category_id?: string;

  @IsOptional()
  @IsString()
  category?: string; // category slug

  @IsOptional()
  @IsString()
  country_id?: string;

  @IsOptional()
  @IsString()
  state_id?: string;

  @IsOptional()
  @IsIn(ARTICLE_LANGUAGES)
  language?: string;

  @IsOptional()
  @IsEnum(ArticleStatus)
  status?: ArticleStatus; // admin only

  @IsOptional()
  @Type(() => String)
  @IsIn(['true', 'false'])
  is_featured?: string;
}

export class CreateArticleCategoryDto {
  @IsNotEmpty({ message: 'Name is required' })
  @IsString({ message: 'Name must be a string' })
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100, { message: 'Name must be at most 100 characters' })
  name: string;

  @IsOptional()
  @IsString({ message: 'Slug must be a string' })
  @MaxLength(100, { message: 'Slug must be at most 100 characters' })
  slug?: string;

  @IsOptional()
  @IsBoolean({ message: 'is_active must be a boolean' })
  is_active?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'order_index must be an integer' })
  @Min(0, { message: 'order_index must be >= 0' })
  order_index?: number;
}

export class UpdateArticleCategoryDto extends PartialType(CreateArticleCategoryDto) {}
