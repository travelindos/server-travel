import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Country as CscCountry, State as CscState } from 'country-state-city';
import Hashids from 'hashids';
import { Repository } from 'typeorm';
import { LocationsService } from '../locations/locations.service';
import { CategoryDestination } from '../destination/entities/category_destination.entity';
import { Roles } from '../users/entities/role.entity';
import { Permission } from '../users/entities/permission.entity';
import { User } from '../users/entities/user.entity';
import { Merek } from '../motors/entities/merek.entity';
import { Motor } from '../motors/entities/motor.entity';
import { MotorTranslation } from '../motors/entities/motor-translation.entity';
import { Variant } from '../motors/entities/variant.entity';
import { MotorPrice, PriceType } from '../motors/entities/motor-price.entity';
import { State } from '../locations/entities/state.entity';
import { Country } from '../locations/entities/country.entity';
import { DocumentCategory } from '../document-visas/entities/document-category.entity';
import { ArticleCategory } from '../articles/entities/article-category.entity';
import { Article, ArticleStatus } from '../articles/entities/article.entity';
import { ArticleTranslation } from '../articles/entities/article-translation.entity';

@Injectable()
export class SeedsService implements OnModuleInit {
  constructor(
    @InjectRepository(CategoryDestination)
    private readonly categoryDestinationRepository: Repository<CategoryDestination>,
    @InjectRepository(Roles)
    private readonly roleRepository: Repository<Roles>,
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Merek)
    private readonly merekRepository: Repository<Merek>,
    @InjectRepository(Motor)
    private readonly motorRepository: Repository<Motor>,
    @InjectRepository(MotorTranslation)
    private readonly translationRepository: Repository<MotorTranslation>,
    @InjectRepository(Variant)
    private readonly variantRepository: Repository<Variant>,
    @InjectRepository(MotorPrice)
    private readonly priceRepository: Repository<MotorPrice>,
    @InjectRepository(State)
    private readonly stateRepository: Repository<State>,
    @InjectRepository(Country)
    private readonly countryRepository: Repository<Country>,
    @InjectRepository(DocumentCategory)
    private readonly documentCategoryRepository: Repository<DocumentCategory>,
    @InjectRepository(ArticleCategory)
    private readonly articleCategoryRepository: Repository<ArticleCategory>,
    @InjectRepository(Article)
    private readonly articleRepository: Repository<Article>,
    @InjectRepository(ArticleTranslation)
    private readonly articleTranslationRepository: Repository<ArticleTranslation>,
    private readonly locationsService: LocationsService,
  ) {}

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async onModuleInit() {
    await this.seedPermissions();
    await this.seedRoles();
    await this.seedDeveloperUser();
    await this.seedCountryAndState();
    await this.seedCategoryDestination();
    await this.seedDocumentCategories();
    await this.seedMotorBrands();
    await this.seedMotors();
    await this.seedArticleCategories();
    await this.seedArticles();
  }

  // seed permissions
  async seedPermissions() {
    const defaultPermissions = [
      { name: 'All Access', code: '*', group: 'system', description: 'Full system access' },
      // Users
      { name: 'Create Users', code: 'users:create', group: 'users', description: 'Create new users' },
      { name: 'Read Users', code: 'users:read', group: 'users', description: 'View company users' },
      { name: 'Update Users', code: 'users:update', group: 'users', description: 'Update existing users' },
      { name: 'Delete Users', code: 'users:delete', group: 'users', description: 'Delete users' },
      // Roles
      { name: 'Create Roles', code: 'roles:create', group: 'roles', description: 'Create new roles' },
      { name: 'Read Roles', code: 'roles:read', group: 'roles', description: 'View roles' },
      { name: 'Update Roles', code: 'roles:update', group: 'roles', description: 'Update existing roles' },
      { name: 'Delete Roles', code: 'roles:delete', group: 'roles', description: 'Delete roles' },
      // Permissions
      { name: 'Create Permissions', code: 'permissions:create', group: 'permissions', description: 'Create new permissions' },
      { name: 'Read Permissions', code: 'permissions:read', group: 'permissions', description: 'View permissions' },
      { name: 'Update Permissions', code: 'permissions:update', group: 'permissions', description: 'Update existing permissions' },
      { name: 'Delete Permissions', code: 'permissions:delete', group: 'permissions', description: 'Delete permissions' },
      // Destinations
      { name: 'Create Destinations', code: 'destinations:create', group: 'destinations', description: 'Create destinations' },
      { name: 'Read Destinations', code: 'destinations:read', group: 'destinations', description: 'View destinations' },
      { name: 'Update Destinations', code: 'destinations:update', group: 'destinations', description: 'Update destinations' },
      { name: 'Delete Destinations', code: 'destinations:delete', group: 'destinations', description: 'Delete destinations' },
      // Entertainment Attractions
      { name: 'Create Entertainment Attractions', code: 'entertainment-attractions:create', group: 'entertainment-attractions', description: 'Create entertainment attractions' },
      { name: 'Read Entertainment Attractions', code: 'entertainment-attractions:read', group: 'entertainment-attractions', description: 'View entertainment attractions' },
      { name: 'Update Entertainment Attractions', code: 'entertainment-attractions:update', group: 'entertainment-attractions', description: 'Update entertainment attractions' },
      { name: 'Delete Entertainment Attractions', code: 'entertainment-attractions:delete', group: 'entertainment-attractions', description: 'Delete entertainment attractions' },
      // Countries
      { name: 'Create Countries', code: 'countries:create', group: 'countries', description: 'Create countries' },
      { name: 'Read Countries', code: 'countries:read', group: 'countries', description: 'View countries' },
      { name: 'Update Countries', code: 'countries:update', group: 'countries', description: 'Update countries' },
      { name: 'Delete Countries', code: 'countries:delete', group: 'countries', description: 'Delete countries' },
      // Add-ons
      { name: 'Create Add-ons', code: 'addons:create', group: 'addons', description: 'Create add-ons' },
      { name: 'Read Add-ons', code: 'addons:read', group: 'addons', description: 'View add-ons' },
      { name: 'Update Add-ons', code: 'addons:update', group: 'addons', description: 'Update add-ons' },
      { name: 'Delete Add-ons', code: 'addons:delete', group: 'addons', description: 'Delete add-ons' },
      // Tourists
      { name: 'Create Tourists', code: 'tourists:create', group: 'tourists', description: 'Create tourists' },
      { name: 'Read Tourists', code: 'tourists:read', group: 'tourists', description: 'View tourists' },
      { name: 'Update Tourists', code: 'tourists:update', group: 'tourists', description: 'Update tourists' },
      { name: 'Delete Tourists', code: 'tourists:delete', group: 'tourists', description: 'Delete tourists' },
      // Motors
      { name: 'Create Motors', code: 'motors:create', group: 'motors', description: 'Create motors' },
      { name: 'Read Motors', code: 'motors:read', group: 'motors', description: 'View motors' },
      { name: 'Update Motors', code: 'motors:update', group: 'motors', description: 'Update motors' },
      { name: 'Delete Motors', code: 'motors:delete', group: 'motors', description: 'Delete motors' },
      // Motor Brands
      { name: 'Create Motor Brands', code: 'motor-brands:create', group: 'motor-brands', description: 'Create motor brands' },
      { name: 'Read Motor Brands', code: 'motor-brands:read', group: 'motor-brands', description: 'View motor brands' },
      { name: 'Update Motor Brands', code: 'motor-brands:update', group: 'motor-brands', description: 'Update motor brands' },
      { name: 'Delete Motor Brands', code: 'motor-brands:delete', group: 'motor-brands', description: 'Delete motor brands' },
      // Articles
      { name: 'Create Articles', code: 'articles:create', group: 'articles', description: 'Create articles' },
      { name: 'Read Articles', code: 'articles:read', group: 'articles', description: 'View all articles (incl. drafts)' },
      { name: 'Update Articles', code: 'articles:update', group: 'articles', description: 'Update articles' },
      { name: 'Delete Articles', code: 'articles:delete', group: 'articles', description: 'Delete articles' },
      // Article Categories
      { name: 'Create Article Categories', code: 'article-categories:create', group: 'article-categories', description: 'Create article categories' },
      { name: 'Read Article Categories', code: 'article-categories:read', group: 'article-categories', description: 'View all article categories' },
      { name: 'Update Article Categories', code: 'article-categories:update', group: 'article-categories', description: 'Update article categories' },
      { name: 'Delete Article Categories', code: 'article-categories:delete', group: 'article-categories', description: 'Delete article categories' },
      // Book Tours
      { name: 'Create Book Tours', code: 'book-tours:create', group: 'book-tours', description: 'Create tour bookings' },
      { name: 'Read Book Tours', code: 'book-tours:read', group: 'book-tours', description: 'View tour bookings' },
      { name: 'Update Book Tours', code: 'book-tours:update', group: 'book-tours', description: 'Update tour bookings' },
      { name: 'Delete Book Tours', code: 'book-tours:delete', group: 'book-tours', description: 'Delete tour bookings' },
      { name: 'Update Status Book Tours', code: 'book-tours:update-status', group: 'book-tours', description: 'Update tour booking status' },
      // Book Motors
      { name: 'Create Book Motors', code: 'book-motors:create', group: 'book-motors', description: 'Create motor bookings' },
      { name: 'Read Book Motors', code: 'book-motors:read', group: 'book-motors', description: 'View motor bookings' },
      { name: 'Update Book Motors', code: 'book-motors:update', group: 'book-motors', description: 'Update motor bookings' },
      { name: 'Delete Book Motors', code: 'book-motors:delete', group: 'book-motors', description: 'Delete motor bookings' },
      { name: 'Update Status Book Motors', code: 'book-motors:update-status', group: 'book-motors', description: 'Update motor booking status' },
      // Payments
      { name: 'Create Payments', code: 'payments:create', group: 'payments', description: 'Create payments' },
      { name: 'Read Payments', code: 'payments:read', group: 'payments', description: 'View payments' },
      { name: 'Update Payments', code: 'payments:update', group: 'payments', description: 'Update payments' },
      { name: 'Delete Payments', code: 'payments:delete', group: 'payments', description: 'Delete payments' },
      { name: 'Capture Payments', code: 'payments:capture', group: 'payments', description: 'Capture payments' },
      { name: 'Cancel Payments', code: 'payments:cancel', group: 'payments', description: 'Cancel payments' },
      // Sales
      { name: 'Read Sales', code: 'sales:read', group: 'sales', description: 'View sales and reports' },
    ];

    for (const permData of defaultPermissions) {
      const existing = await this.permissionRepository.findOneBy({ code: permData.code });
      if (!existing) {
        const newPerm = this.permissionRepository.create(permData);
        await this.permissionRepository.save(newPerm);
        console.log(`Permission ${permData.name} created successfully.`);
      }
    }
  }

  // seed roles
  async seedRoles() {
    const defaultRoles = [
      {
        name: 'Owner',
        code: 'owner',
        level: 100,
        self_register: true,
        permissions: ['*'],
        description: 'Company owner with full access',
      },
      {
        name: 'Developer',
        code: 'developer',
        level: 100,
        self_register: false,
        permissions: ['*'],
        description: 'System developer role',
      },
      {
        name: 'Admin',
        code: 'admin',
        level: 80,
        self_register: false,
        permissions: [
          'users:*',
          'roles:*',
          'permissions:*',
          'destinations:*',
          'entertainment-attractions:*',
          'countries:*',
          'addons:*',
          'tourists:*',
          'motors:*',
          'motor-brands:*',
          'book-tours:*',
          'book-motors:*',
          'book-entertainment-attractions:*',
          'document-visas:*',
          'book-document-visas:*',
          'payments:*',
          'sales:*',
        ],
        description: 'Administrator role for internal management',
      },
      {
        name: 'Guide',
        code: 'guide',
        level: 60,
        self_register: false,
        permissions: ['book-tours:read', 'book-motors:read', 'motors:read', 'destinations:read'],
        description: 'Tour guide role with read-only access to assignments',
      },
    ];

    // Clean up legacy 'traveller' role if exists in internal RBAC table
    const legacyTraveller = await this.roleRepository.findOneBy({
      code: 'traveller',
    });
    if (legacyTraveller) {
      await this.roleRepository.remove(legacyTraveller);
      console.log('Legacy Traveller role removed from internal RBAC roles table.');
    }

    for (const roleData of defaultRoles) {
      const existingRole = await this.roleRepository.findOneBy({
        code: roleData.code,
      });

      if (!existingRole) {
        const newRole = this.roleRepository.create(roleData);
        await this.roleRepository.save(newRole);
        console.log(`Role ${roleData.name} created successfully.`);
      } else if (!existingRole.permissions) {
        existingRole.permissions = roleData.permissions;
        await this.roleRepository.save(existingRole);
      }
    }
  }

  // seed developer user
  async seedDeveloperUser() {
    const developerEmail = 'travelindo@gmail.com';
    const developerRole = await this.roleRepository.findOneBy({
      code: 'developer',
    });

    if (!developerRole) {
      console.log('Role Developer not found, skipping developer user seed.');
      return;
    }

    const existingUser = await this.userRepository.findOneBy({
      email: developerEmail,
    });

    if (!existingUser) {
      const hashIds = new Hashids(process.env.ID_SECRET, 10);
      const hashPassword = await bcrypt.hash('Omah1suro!', 10);

      const newUser = this.userRepository.create({
        id: hashIds.encode(Date.now()),
        name: 'Developer',
        email: developerEmail,
        password: hashPassword,
        role: developerRole,
        is_verified: true,
      });

      await this.userRepository.save(newUser);
      console.log(`User Developer created successfully.`);
    } else {
      console.log(`User Developer already exists.`);
    }
  }

  // seed country & state
  async seedCountryAndState() {
    const countriesToSeed = ['ID', 'TR']; // Indonesia dan Turkey
    for (const countryCode of countriesToSeed) {
      await this.locationsService.seedCountryAndState(countryCode);
    }
  }

  // seed category destination
  async seedCategoryDestination() {
    const defaultCategoryDestination = [
      { name: 'Religion', code: 'religion' },
      { name: 'Adventure', code: 'adventure' },
      { name: 'Culture', code: 'culture' },
      { name: 'Traveling', code: 'traveling' },
    ];

    for (const categoryDestinationData of defaultCategoryDestination) {
      const existingCategoryDestination =
        await this.categoryDestinationRepository.findOneBy({
          code: categoryDestinationData.code,
        });

      if (!existingCategoryDestination) {
        const newCategoryDestination =
          this.categoryDestinationRepository.create(categoryDestinationData);
        await this.categoryDestinationRepository.save(newCategoryDestination);
        console.log(
          `Category Destination ${categoryDestinationData.name} created successfully.`,
        );
      }
    }
  }

  // seed document categories
  async seedDocumentCategories() {
    const defaultCategories = [
      {
        name: 'Visa',
        slug: 'visa',
        icon: 'passport',
        order_priority: 1,
      },
      {
        name: 'Paspor / Passport',
        slug: 'passport',
        icon: 'book-bookmark',
        order_priority: 2,
      },
      {
        name: 'Legalisasi Dokumen',
        slug: 'legalisation',
        icon: 'file-check',
        order_priority: 3,
      },
      {
        name: 'Penerjemah Tersumpah',
        slug: 'sworn-translator',
        icon: 'languages',
        order_priority: 4,
      },
      {
        name: 'Asuransi Perjalanan',
        slug: 'travel-insurance',
        icon: 'shield-check',
        order_priority: 5,
      },
    ];

    // 1. Ensure all 5 standard categories exist with clean Hashids
    for (const catData of defaultCategories) {
      let existing = await this.documentCategoryRepository.findOne({
        where: { slug: catData.slug },
      });

      // If it exists but has legacy ID (starts with 'cat_'), delete it so it can be re-created with Hashids
      if (existing && existing.id.startsWith('cat_')) {
        await this.documentCategoryRepository.query('SET FOREIGN_KEY_CHECKS = 0');
        await this.documentCategoryRepository.delete(existing.id);
        await this.documentCategoryRepository.query('SET FOREIGN_KEY_CHECKS = 1');
        existing = null;
      }

      if (!existing) {
        const newCategory = this.documentCategoryRepository.create({
          name: catData.name,
          slug: catData.slug,
          icon: catData.icon,
          order_priority: catData.order_priority,
          is_active: true,
        });
        await this.documentCategoryRepository.save(newCategory);
      }
    }

    // 2. Clean up any remaining legacy test records ('cat_%', duplicate 'legalization', 'translation', or tmp slugs)
    try {
      await this.documentCategoryRepository.query('SET FOREIGN_KEY_CHECKS = 0');
      const visaCat = await this.documentCategoryRepository.findOne({
        where: { slug: 'visa' },
      });
      if (visaCat) {
        await this.documentCategoryRepository
          .query(
            `
          UPDATE documents_visa SET category_id = ? 
          WHERE category_id LIKE 'cat_%' OR category_id NOT IN (SELECT id FROM document_categories)
        `,
            [visaCat.id],
          )
          .catch(() => {});
      }
      await this.documentCategoryRepository.query(`
        DELETE FROM document_categories 
        WHERE id LIKE 'cat_%' 
           OR slug LIKE '%_tmp_%' 
           OR slug IN ('translation', 'legalization')
      `);
      await this.documentCategoryRepository.query('SET FOREIGN_KEY_CHECKS = 1');
    } catch (e) {
      await this.documentCategoryRepository
        .query('SET FOREIGN_KEY_CHECKS = 1')
        .catch(() => {});
    }
  }

  // seed motor brands (merek motor)
  async seedMotorBrands() {
    const defaultMotorBrands = [
      'Honda',
      'Yamaha',
      'Kawasaki',
      'Suzuki',
      'Vespa',
      'BMW',
      'Ducati',
      'Royal Enfield',
      'KTM',
    ];

    for (const brandName of defaultMotorBrands) {
      const existingBrand = await this.merekRepository.findOneBy({
        name_merek: brandName,
      });

      if (!existingBrand) {
        const newBrand = this.merekRepository.create({
          name_merek: brandName,
        });
        await this.merekRepository.save(newBrand);
        console.log(`Motor Brand ${brandName} created successfully.`);
      }
    }
  }

  // seed motors with Unsplash thumbnails, translations (id, en, tr), variants, and USD prices
  async seedMotors() {
    const existingMotorsCount = await this.motorRepository.count();
    if (existingMotorsCount > 0) {
      console.log('Motors already seeded, skipping motor seed.');
      return;
    }

    const [yamahaBrand, vespaBrand, hondaBrand, kawasakiBrand] = await Promise.all([
      this.merekRepository.findOneBy({ name_merek: 'Yamaha' }),
      this.merekRepository.findOneBy({ name_merek: 'Vespa' }),
      this.merekRepository.findOneBy({ name_merek: 'Honda' }),
      this.merekRepository.findOneBy({ name_merek: 'Kawasaki' }),
    ]);

    const stateBali = await this.stateRepository.findOne({
      where: { name: 'Bali' },
      relations: ['country'],
    });

    if (!yamahaBrand || !stateBali) {
      console.log('Required brand or state not found for seeding motors, skipping.');
      return;
    }

    const defaultMotors = [
      {
        merek: yamahaBrand,
        state: stateBali,
        country: stateBali.country,
        engine_cc: 155,
        thumbnail: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&auto=format&fit=crop&q=80',
        is_available: true,
        translations: [
          {
            language_code: 'id',
            name_motor: 'Yamaha NMAX 155cc',
            description: 'Motor matic premium yang nyaman untuk touring dan keliling pulau Bali.',
          },
          {
            language_code: 'en',
            name_motor: 'Yamaha NMAX 155cc',
            description: 'Comfortable premium scooter ideal for touring around Bali.',
          },
          {
            language_code: 'tr',
            name_motor: 'Yamaha NMAX 155cc',
            description: 'Bali adasında gezmek ve tur yapmak için ideal konforlu premium skuter.',
          },
        ],
        variants: [{ color: 'Matte Black' }, { color: 'Prestige Silver' }],
        prices: [
          { price_type: PriceType.DAILY, price: 10.0 },
          { price_type: PriceType.WEEKLY, price: 60.0 },
        ],
      },
      {
        merek: vespaBrand || yamahaBrand,
        state: stateBali,
        country: stateBali.country,
        engine_cc: 150,
        thumbnail: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=800&auto=format&fit=crop&q=80',
        is_available: true,
        translations: [
          {
            language_code: 'id',
            name_motor: 'Vespa Primavera 150cc',
            description: 'Skuter ikonik bergaya klasik Italia yang stylish untuk menikmati keindahan kota.',
          },
          {
            language_code: 'en',
            name_motor: 'Vespa Primavera 150cc',
            description: 'Iconic Italian classic-style scooter perfect for stylish city cruising.',
          },
          {
            language_code: 'tr',
            name_motor: 'Vespa Primavera 150cc',
            description: 'Şehirde şık bir sürüş için mükemmel ikonik İtalyan klasik tarzı skuter.',
          },
        ],
        variants: [{ color: 'White Innocenza' }, { color: 'Red Passione' }],
        prices: [
          { price_type: PriceType.DAILY, price: 15.0 },
          { price_type: PriceType.WEEKLY, price: 90.0 },
        ],
      },
      {
        merek: hondaBrand || yamahaBrand,
        state: stateBali,
        country: stateBali.country,
        engine_cc: 160,
        thumbnail: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800&auto=format&fit=crop&q=80',
        is_available: true,
        translations: [
          {
            language_code: 'id',
            name_motor: 'Honda PCX 160cc',
            description: 'Motor matic mewah berteknologi tinggi dengan kenyamanan berkendara terbaik.',
          },
          {
            language_code: 'en',
            name_motor: 'Honda PCX 160cc',
            description: 'High-tech luxury scooter with top-tier riding comfort.',
          },
          {
            language_code: 'tr',
            name_motor: 'Honda PCX 160cc',
            description: 'Üst düzey sürüş konforuna sahip yüksek teknolojili lüks skuter.',
          },
        ],
        variants: [{ color: 'Wonderful White' }, { color: 'Brilliant Black' }],
        prices: [
          { price_type: PriceType.DAILY, price: 12.0 },
          { price_type: PriceType.WEEKLY, price: 72.0 },
        ],
      },
    ];

    for (const motorData of defaultMotors) {
      const { translations, variants, prices, ...baseData } = motorData;
      const motorEntity = this.motorRepository.create(baseData);
      const savedMotor = await this.motorRepository.save(motorEntity);

      const transEntities = translations.map((t) =>
        this.translationRepository.create({
          ...t,
          motor: savedMotor,
          slug: this.generateSlug(t.name_motor),
        }),
      );
      await this.translationRepository.save(transEntities);

      const varEntities = variants.map((v) =>
        this.variantRepository.create({
          ...v,
          motor: savedMotor,
        }),
      );
      await this.variantRepository.save(varEntities);

      const priceEntities = prices.map((p) =>
        this.priceRepository.create({
          ...p,
          motor: savedMotor,
        }),
      );
      await this.priceRepository.save(priceEntities);

      console.log(`Motor ${translations[0].name_motor} seeded successfully with Unsplash thumbnail.`);
    }
  }

  // seed article categories
  async seedArticleCategories() {
    const defaultCategories = [
      { name: 'Travel Guide', slug: 'travel-guide', order_index: 1 },
      { name: 'Tips & Visa', slug: 'tips-visa', order_index: 2 },
      { name: 'Motorbike Rental', slug: 'motorbike-rental', order_index: 3 },
      { name: 'Health Tourism', slug: 'health-tourism', order_index: 4 },
    ];

    for (const cat of defaultCategories) {
      const existing = await this.articleCategoryRepository.findOneBy({ slug: cat.slug });
      if (!existing) {
        await this.articleCategoryRepository.save(
          this.articleCategoryRepository.create({ ...cat, is_active: true }),
        );
      }
    }
  }

  // seed dummy articles (2 published + 1 draft, multi-language SEO + GEO)
  async seedArticles() {
    const count = await this.articleRepository.count();
    if (count > 0) {
      console.log('Articles already seeded, skipping article seed.');
      return;
    }

    const [travelCat, motorCat, healthCat] = await Promise.all([
      this.articleCategoryRepository.findOneBy({ slug: 'travel-guide' }),
      this.articleCategoryRepository.findOneBy({ slug: 'motorbike-rental' }),
      this.articleCategoryRepository.findOneBy({ slug: 'health-tourism' }),
    ]);

    const [author, stateIstanbul, stateBali] = await Promise.all([
      this.userRepository.findOneBy({ email: 'travelindo@gmail.com' }),
      this.stateRepository.findOne({ where: { name: 'Istanbul' }, relations: ['country'] }),
      this.stateRepository.findOne({ where: { name: 'Bali' }, relations: ['country'] }),
    ]);

    const dummyArticles = [
      {
        category: travelCat ?? undefined,
        country: stateIstanbul?.country,
        state: stateIstanbul ?? undefined,
        author: author ?? undefined,
        thumbnail: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1200&q=80',
        status: ArticleStatus.PUBLISHED,
        published_at: new Date('2026-10-20T09:00:00Z'),
        is_featured: true,
        no_index: false,
        translations: [
          {
            language_code: 'id',
            title: 'Panduan Wisata Istanbul & Cappadocia untuk Traveler Indonesia',
            slug: 'panduan-wisata-istanbul-cappadocia-untuk-traveler-indonesia',
            excerpt:
              'Panduan lengkap liburan ke Istanbul dan Cappadocia: waktu terbaik berkunjung, estimasi biaya, dan tips balon udara.',
            content:
              '<h2>Mengapa Mengunjungi Istanbul & Cappadocia?</h2><p>Istanbul memadukan sejarah Kesultanan Utsmaniyah dan Eropa, sementara Cappadocia menawarkan pemandangan lembah batu vulkanik dengan balon udara ikonik setiap pagi.</p><h2>Waktu Terbaik Berkunjung</h2><p>Musim semi (April–Mei) dan musim gugur (September–Oktober) memberikan cuaca sejuk dan peluang terbang balon udara paling tinggi.</p>',
            meta_title: 'Panduan Wisata Istanbul & Cappadocia | Pacific Travelindo',
            meta_description:
              'Panduan lengkap liburan ke Istanbul & Cappadocia: waktu terbaik, tips balon udara, dan rekomendasi paket tur untuk traveler Indonesia.',
            focus_keyword: 'wisata istanbul cappadocia',
            keywords: ['wisata turki', 'istanbul', 'cappadocia', 'paket tour turki'],
            og_image_alt: 'Pemandangan Istanbul dan balon udara Cappadocia',
            reading_time_minutes: 2,
            key_takeaways: [
              'Musim semi dan gugur adalah waktu terbaik untuk naik balon udara.',
              'Siapkan jaket hangat untuk penerbangan balon udara pagi hari.',
              'Gabungkan Istanbul (3 hari) dan Cappadocia (2 hari) untuk rute ideal.',
            ],
            faq: [
              {
                question: 'Apakah WNI perlu visa untuk berwisata ke Turki?',
                answer: 'Untuk paspor Indonesia biasa, syarat bebas visa atau e-Visa mengikuti kebijakan terbaru imigrasi Turki sebelum keberangkatan.',
              },
              {
                question: 'Berapa hari ideal liburan di Istanbul dan Cappadocia?',
                answer: 'Minimal 5 sampai 7 hari sudah cukup untuk menikmati kedua destinasi utama tersebut.',
              },
            ],
            cta_label: 'Lihat Paket Tour Turki',
            cta_url: '/tour-holiday-religion',
          },
          {
            language_code: 'en',
            title: 'Complete Istanbul & Cappadocia Travel Guide',
            slug: 'complete-istanbul-cappadocia-travel-guide',
            excerpt:
              'Everything you need to plan your Istanbul and Cappadocia trip: best seasons, hot air balloon tips, and recommended itinerary.',
            content:
              '<h2>Why Visit Istanbul & Cappadocia?</h2><p>Istanbul bridges Europe and Asia with centuries of heritage, while Cappadocia is world-famous for fairy chimneys and sunrise hot air balloons.</p><h2>Best Time to Visit</h2><p>Spring (April–May) and autumn (September–October) bring mild weather and clear skies for balloon flights.</p>',
            meta_title: 'Istanbul & Cappadocia Travel Guide | Pacific Travelindo',
            meta_description:
              'Plan your Istanbul & Cappadocia trip with best travel seasons, hot air balloon tips, and curated tour packages.',
            focus_keyword: 'istanbul cappadocia travel guide',
            keywords: ['turkey travel', 'istanbul', 'cappadocia', 'hot air balloon'],
            og_image_alt: 'Istanbul skyline and Cappadocia hot air balloons',
            reading_time_minutes: 2,
            key_takeaways: [
              'April–May and September–October offer the best weather.',
              'Book hot air balloon rides early in your stay in case of wind delays.',
            ],
            faq: [
              {
                question: 'How many days do you need for Istanbul and Cappadocia?',
                answer: 'Five to seven days allows a comfortable pace across both regions.',
              },
            ],
            cta_label: 'Explore Turkey Tours',
            cta_url: '/tour-holiday-religion',
          },
          {
            language_code: 'tr',
            title: 'İstanbul ve Kapadokya Gezi Rehberi',
            slug: 'istanbul-ve-kapadokya-gezi-rehberi',
            excerpt:
              'İstanbul ve Kapadokya seyahatiniz için en iyi sezonlar, sıcak hava balonu ipuçları ve önerilen tur rotaları.',
            content:
              '<h2>İstanbul ve Kapadokya Neden Ziyaret Edilmeli?</h2><p>İstanbul tarihi dokusuyla büyülerken Kapadokya peri bacaları ve gün doğumu balon turlarıyla eşsiz bir deneyim sunar.</p>',
            meta_title: 'İstanbul ve Kapadokya Gezi Rehberi',
            meta_description:
              'İstanbul ve Kapadokya seyahatiniz için en iyi dönemler, balon turu ipuçları ve gezi önerileri.',
            focus_keyword: 'istanbul kapadokya gezi',
            keywords: ['istanbul', 'kapadokya', 'gezi rehberi'],
            reading_time_minutes: 1,
            cta_label: 'Tur Paketlerini İncele',
            cta_url: '/tour-holiday-religion',
          },
        ],
      },
      {
        category: motorCat ?? undefined,
        country: stateBali?.country,
        state: stateBali ?? undefined,
        author: author ?? undefined,
        thumbnail: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=1200&q=80',
        status: ArticleStatus.PUBLISHED,
        published_at: new Date('2026-10-25T09:00:00Z'),
        is_featured: false,
        no_index: false,
        translations: [
          {
            language_code: 'id',
            title: 'Tips Sewa Motor di Bali agar Aman dan Nyaman',
            slug: 'tips-sewa-motor-di-bali-agar-aman-dan-nyaman',
            excerpt:
              'Persiapan sebelum menyewa motor di Bali mulai dari kelengkapan SIM, pilihan cc motor, hingga pengecekan unit.',
            content:
              '<h2>Pilih Motor Sesuai Rute</h2><p>Untuk area Canggu dan Seminyak, skutik 125cc–155cc seperti NMAX atau PCX sangat nyaman. Jika menuju Uluwatu atau Ubud yang menanjak, pastikan kondisi rem dan ban prima.</p><h2>Dokumen yang Wajib Dibawa</h2><p>Selalu bawa SIM C aktif atau SIM Internasional serta gunakan helm standar SNI selama berkendara.</p>',
            meta_title: 'Tips Sewa Motor di Bali Aman & Nyaman',
            meta_description:
              'Simak tips sewa motor di Bali: syarat SIM, pilihan motor matic terbaik, dan cek kondisi unit sebelum jalan.',
            focus_keyword: 'sewa motor bali',
            keywords: ['sewa motor bali', 'rental motor bali', 'tips bali'],
            reading_time_minutes: 1,
            key_takeaways: [
              'Pilih motor 150cc+ jika berboncengan menuju area perbukitan.',
              'Dokumentasikan kondisi bodi motor saat serah terima.',
            ],
            faq: [
              {
                question: 'Apakah sewa motor di Bali sudah termasuk helm?',
                answer: 'Ya, setiap penyewaan motor di Pacific Travelindo sudah termasuk 2 helm standar.',
              },
            ],
            cta_label: 'Sewa Motor Sekarang',
            cta_url: '/motor-bike',
          },
          {
            language_code: 'en',
            title: 'Tips for Renting a Motorbike Safely in Bali',
            slug: 'tips-for-renting-a-motorbike-safely-in-bali',
            excerpt:
              'Essential checklist before renting a scooter in Bali: license requirements, engine size, and safety inspection.',
            content:
              '<h2>Pick the Right Scooter</h2><p>A 125cc–155cc automatic scooter handles Canggu, Seminyak, and Ubud hills effortlessly. Always test brakes and lights before departing.</p>',
            meta_title: 'Tips for Renting a Motorbike in Bali',
            meta_description:
              'Checklist for renting a motorbike in Bali: International Driving Permit, scooter choice, and safety checks.',
            focus_keyword: 'rent motorbike bali',
            keywords: ['bali motorbike rental', 'bali scooter', 'bali travel tips'],
            reading_time_minutes: 1,
            cta_label: 'Browse Motorbikes',
            cta_url: '/motor-bike',
          },
        ],
      },
      {
        category: healthCat ?? undefined,
        country: stateIstanbul?.country,
        state: stateIstanbul ?? undefined,
        author: author ?? undefined,
        thumbnail: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=1200&q=80',
        status: ArticleStatus.DRAFT,
        published_at: null,
        is_featured: false,
        no_index: false,
        translations: [
          {
            language_code: 'id',
            title: 'Draft: Layanan Pendampingan Rumah Sakit di Turki',
            slug: 'draft-layanan-pendampingan-rumah-sakit-di-turki',
            excerpt:
              'Artikel draft untuk menguji bahwa API publik menyembunyikan draft sedangkan API admin menampilkannya.',
            content:
              '<p>Ini adalah artikel berstatus draft untuk simulasi testing di Postman antara endpoint public (/articles) dan endpoint admin (/admin/articles).</p>',
            meta_description:
              'Draft artikel pendampingan rumah sakit dan penerjemah medis di Turki untuk pengujian API.',
            reading_time_minutes: 1,
            cta_label: 'Konsultasi Health Tourism',
            cta_url: '/health-tourism',
          },
        ],
      },
    ];

    for (const item of dummyArticles) {
      const { translations, ...articleData } = item;
      const savedArticle = await this.articleRepository.save(
        this.articleRepository.create(articleData as Partial<Article>),
      );
      await this.articleTranslationRepository.save(
        translations.map((t) =>
          this.articleTranslationRepository.create({
            ...t,
            article: savedArticle,
          } as Partial<ArticleTranslation>),
        ),
      );
    }

    console.log(`Seeded ${dummyArticles.length} dummy articles (2 published, 1 draft).`);
  }
}
