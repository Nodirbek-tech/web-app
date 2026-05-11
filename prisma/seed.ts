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
