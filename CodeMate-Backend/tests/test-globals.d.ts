import type { PrismaClient } from "@prisma/client";
import type { Miniflare } from "miniflare";

declare global {
  var __codemateD1: D1Database | undefined;
  var __codemateDb: PrismaClient | undefined;
  var __codemateMiniflare: Miniflare | undefined;
}

export {};
