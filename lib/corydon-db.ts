import { PrismaClient } from "@prisma/client";

const globalDb = globalThis as unknown as {
  corydonPrisma?: PrismaClient;
};

export function corydonDb() {
  const url = process.env.CORYDON_DATABASE_URL;

  if (!url) {
    throw new Error("Corydon database not configured");
  }

  return globalDb.corydonPrisma ?? (
    globalDb.corydonPrisma = new PrismaClient({
      datasourceUrl: url
    })
  );
}
