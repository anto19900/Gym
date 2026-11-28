import type { PrismaClient } from "@prisma/client";
import { creaPrismaClient } from "./db/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? creaPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
