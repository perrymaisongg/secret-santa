import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Next.js и Socket.IO работают в одном процессе, но загружают этот модуль
// по отдельности, поэтому общий клиент (и пул соединений) живёт в globalThis
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX ?? 10),
  });
  return new PrismaClient({ adapter });
}

export const db = (globalForPrisma.prisma ??= createClient());
