import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  cheezuPrisma?: PrismaClient;
};

/** Shared PrismaClient singleton safe for hot-reload development environments. */
export const prisma =
  globalForPrisma.cheezuPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.cheezuPrisma = prisma;
}

export * from '@prisma/client';
