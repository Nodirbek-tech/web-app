import { PrismaClient, ProductType, AdminRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@starpay.uz';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin12345!';

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.adminUser.create({
      data: {
        email: adminEmail,
        passwordHash,
        fullName: 'Super Admin',
        role: AdminRole.SUPER_ADMIN,
        isActive: true,
      },
    });
    console.log(`Admin user created: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  const products = [
    {
      type: ProductType.TELEGRAM_STARS,
      title: '50 Telegram Stars',
      description: 'Buy 50 Telegram Stars instantly',
      amount: 50,
      durationMonths: null,
      priceUzs: 12999,
      sortOrder: 1,
    },
    {
      type: ProductType.TELEGRAM_STARS,
      title: '100 Telegram Stars',
      description: 'Buy 100 Telegram Stars instantly',
      amount: 100,
      durationMonths: null,
      priceUzs: 25999,
      sortOrder: 2,
    },
    {
      type: ProductType.TELEGRAM_STARS,
      title: '500 Telegram Stars',
      description: 'Buy 500 Telegram Stars instantly',
      amount: 500,
      durationMonths: null,
      priceUzs: 129999,
      sortOrder: 3,
    },
    {
      type: ProductType.TELEGRAM_STARS,
      title: '1000 Telegram Stars',
      description: 'Buy 1000 Telegram Stars instantly',
      amount: 1000,
      durationMonths: null,
      priceUzs: 259999,
      sortOrder: 4,
    },
    {
      type: ProductType.TELEGRAM_PREMIUM,
      title: 'Telegram Premium 3 months',
      description: 'Telegram Premium subscription for 3 months',
      amount: null,
      durationMonths: 3,
      priceUzs: 159999,
      sortOrder: 5,
    },
    {
      type: ProductType.TELEGRAM_PREMIUM,
      title: 'Telegram Premium 6 months',
      description: 'Telegram Premium subscription for 6 months',
      amount: null,
      durationMonths: 6,
      priceUzs: 219999,
      sortOrder: 6,
    },
    {
      type: ProductType.TELEGRAM_PREMIUM,
      title: 'Telegram Premium 12 months',
      description: 'Telegram Premium subscription for 12 months',
      amount: null,
      durationMonths: 12,
      priceUzs: 389999,
      sortOrder: 7,
    },
  ];

  for (const product of products) {
    const existing = await prisma.product.findFirst({
      where: { title: product.title },
    });

    if (!existing) {
      await prisma.product.create({ data: product });
      console.log(`Product created: ${product.title}`);
    } else {
      console.log(`Product already exists: ${product.title}`);
    }
  }

  const referralRules = [
    { name: 'Stars 100+', productType: ProductType.TELEGRAM_STARS, minStarsAmount: 100, rewardStars: 5, rewardMode: 'FIXED', priority: 1 },
    { name: 'Stars 500+', productType: ProductType.TELEGRAM_STARS, minStarsAmount: 500, rewardStars: 25, rewardMode: 'FIXED', priority: 2 },
    { name: 'Stars 1000+', productType: ProductType.TELEGRAM_STARS, minStarsAmount: 1000, rewardStars: 50, rewardMode: 'FIXED', priority: 3 },
    { name: 'Premium Any', productType: ProductType.TELEGRAM_PREMIUM, minStarsAmount: null, rewardStars: 15, rewardMode: 'FIXED', priority: 1 },
  ] as const;

  for (const rule of referralRules) {
    const existing = await (prisma as any).referralRule.findFirst({ where: { name: rule.name } });
    if (!existing) {
      await (prisma as any).referralRule.create({ data: { ...rule, isActive: true } });
      console.log(`Referral rule created: ${rule.name}`);
    } else {
      console.log(`Referral rule already exists: ${rule.name}`);
    }
  }

  // ─── Inventory Accounts ─────────────────────────────────────────────────────

  const inventoryAccounts = [
    { name: 'provider_1', availableStars: 10000 },
    { name: 'provider_2', availableStars: 5000 },
  ];

  for (const acc of inventoryAccounts) {
    const existing = await (prisma as any).inventoryAccount.findFirst({
      where: { name: acc.name },
    });

    if (!existing) {
      const created = await (prisma as any).inventoryAccount.create({
        data: {
          name: acc.name,
          providerType: 'MOCK',
          status: 'ACTIVE',
          availableStars: acc.availableStars,
          lowBalanceThreshold: 100,
        },
      });

      await (prisma as any).inventoryLedgerEntry.create({
        data: {
          inventoryAccountId: created.id,
          type: 'STOCK_IN',
          amount: acc.availableStars,
          balanceBefore: { availableStars: 0, reservedStars: 0, deliveredStars: 0 },
          balanceAfter: { availableStars: acc.availableStars, reservedStars: 0, deliveredStars: 0 },
          metadata: { reason: 'Initial seed stock' },
        },
      });

      console.log(`Inventory account created: ${acc.name} (${acc.availableStars} stars)`);
    } else {
      console.log(`Inventory account already exists: ${acc.name}`);
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
