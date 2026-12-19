import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export const publicUser = { id: true, username: true, email: true, name: true } as const;
