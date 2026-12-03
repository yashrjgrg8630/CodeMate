import { PrismaClient } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";

export type Db = PrismaClient;

export function createPrisma(database: D1Database): Db {
  return new PrismaClient({ adapter: new PrismaD1(database) });
}
