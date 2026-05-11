# StarPay Uzbekistan API — Phase 1

Backend for Telegram Mini App fintech platform selling Telegram Stars and Telegram Premium via UZS payments.

## Tech Stack

- NestJS 10
- TypeScript 5
- Prisma ORM 5
- PostgreSQL
- JWT Authentication
- Pino Logger
- Swagger

## Setup (Windows)

```cmd
cd server
npm install
```

Create PostgreSQL database:
```sql
CREATE DATABASE starpay_uzbekistan;
```

Copy environment file:
```cmd
copy .env.example .env
```

Generate Prisma client:
```cmd
npx prisma generate
```

Run migrations:
```cmd
npx prisma migrate dev --name init
```

Seed database (creates admin + products):
```cmd
npm run prisma:seed
```

Start development server:
```cmd
npm run start:dev
```

## Available Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /api/v1/auth/admin/login | Public | Admin login |
| GET | /api/v1/admin/me | JWT | Current admin profile |
| GET | /api/v1/users | JWT + Admin | List all users |
| GET | /api/v1/health | Public | Health check |

## Swagger Docs

Open: http://localhost:4000/api/docs

## Default Admin Credentials

```
Email:    admin@starpay.uz
Password: Admin12345!
```

## Scripts

```cmd
npm run start:dev       # Development with hot reload
npm run build           # TypeScript build
npm run start:prod      # Production (after build)
npm run prisma:generate # Generate Prisma client
npm run prisma:migrate  # Run migrations
npm run prisma:studio   # Prisma Studio GUI
npm run prisma:seed     # Seed initial data
npm run lint            # ESLint
npm run format          # Prettier
```

## Project Structure

```
server/
├── prisma/
│   ├── schema.prisma       # Database schema
│   └── seed.ts             # Seed data
├── src/
│   ├── main.ts             # App bootstrap
│   ├── app.module.ts       # Root module
│   ├── common/             # Shared utilities
│   │   ├── constants/
│   │   ├── decorators/
│   │   ├── dto/
│   │   ├── enums/
│   │   ├── filters/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   ├── interfaces/
│   │   ├── middleware/
│   │   └── utils/
│   ├── config/             # App configuration
│   ├── database/           # Prisma module
│   ├── logger/             # Pino logger
│   ├── auth/               # JWT authentication
│   ├── admin/              # Admin endpoints
│   ├── users/              # User management
│   └── health/             # Health check
├── .env
├── .env.example
├── package.json
├── tsconfig.json
├── tsconfig.build.json
└── nest-cli.json
```

## Seeded Products

| Product | Price (UZS) |
|---------|------------|
| 50 Telegram Stars | 12,999 |
| 100 Telegram Stars | 25,999 |
| 500 Telegram Stars | 129,999 |
| 1,000 Telegram Stars | 259,999 |
| Telegram Premium 3 months | 159,999 |
| Telegram Premium 6 months | 219,999 |
| Telegram Premium 12 months | 389,999 |
