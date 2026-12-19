import logger from "../logger";
import type { RequestHandler } from "express";
import bcrypt from "bcryptjs";

import { prisma, publicUser } from "../../prisma/client";
import { issueAccessToken, issueRefreshToken, tokenDigest, verifiedPayload } from "../tokens";
import type { Prisma } from "@prisma/client";

async function createSession(tx: Prisma.TransactionClient, userId: number) {
  const refreshToken = issueRefreshToken(userId);
  const session = await tx.refreshToken.create({ data: { userId, token: tokenDigest(refreshToken) } });

  return { accessToken: issueAccessToken(userId, session.id), refreshToken };
}

export const register: RequestHandler = async (_req, res) => {
  const { password, ...profile } = res.locals.body;
  const hash = await bcrypt.hash(password, 12);

  const result = await prisma.$transaction(async tx => {
    const user = await tx.user.create({ data: { ...profile, password: hash }, select: publicUser });
    const tokens = await createSession(tx, user.id);

    return { user, ...tokens };
  });

  logger.info({ userId: result.user.id }, "User registered");
  res.status(201).json(result);
};

export const login: RequestHandler = async (_req, res) => {
  const { username, password } = res.locals.body;
  const account = await prisma.user.findUnique({ where: { username }, select: { ...publicUser, password: true } });

  if (!account || Buffer.byteLength(password) > 72 || !(await bcrypt.compare(password, account.password))) {
    res.status(401).json({ message: "Invalid credentials" });

    return;
  }

  const { password: _hash, ...user } = account;
  const tokens = await prisma.$transaction(async tx => {
    await tx.refreshToken.deleteMany({ where: { userId: user.id } });

    return createSession(tx, user.id);
  });

  logger.info({ userId: user.id }, "User logged in");
  res.json({ user, ...tokens });
};

export const refresh: RequestHandler = async (_req, res) => {
  const { refreshToken } = res.locals.body;
  const userId = Number(verifiedPayload(refreshToken, "refresh")?.sub);

  if (userId) {
    const nextToken = issueRefreshToken(userId);
    const [session] = await prisma.refreshToken.updateManyAndReturn({
      where: { userId, token: tokenDigest(refreshToken) },
      data: { token: tokenDigest(nextToken) },
      select: { id: true },
    });

    if (session) {
      res.json({ accessToken: issueAccessToken(userId, session.id), refreshToken: nextToken });

      return;
    }
  }

  res.status(401).json({ message: "Invalid refresh token" });
};

export const logout: RequestHandler = async (req, res) => {
  await prisma.refreshToken.deleteMany({ where: { userId: req.user!.sub, id: req.user!.sessionId } });

  res.status(204).end();
};

export const me: RequestHandler = async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.sub }, select: { ...publicUser, createdAt: true } });

  res.json(user);
};
