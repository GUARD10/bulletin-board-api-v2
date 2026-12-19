import type { RequestHandler } from "express";

import { prisma } from "../../prisma/client";
import { verifiedPayload } from "../tokens";

declare global {
  namespace Express {
    interface Request { user?: { sub: number, sessionId: number } }
  }
}

export const verifyAccess: RequestHandler = (req, res, next) => {
  const match = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") ?? "");
  const payload = match ? verifiedPayload(match[1], "access") : undefined;

  if (!payload || !Number.isSafeInteger(payload.sessionId) || payload.sessionId < 1) {
    res.status(401).json({ message: "Unauthorized" });

    return;
  }

  req.user = { sub: Number(payload.sub), sessionId: payload.sessionId };

  next();
};

const requireSession: RequestHandler = async (req, res, next) => {
  const { sub, sessionId } = req.user!;
  const session = await prisma.refreshToken.findUnique({ where: { id: sessionId, userId: sub }, select: { id: true } });

  if (!session) {
    res.status(401).json({ message: "Unauthorized" });

    return;
  }

  next();
};

export const authenticate = [verifyAccess, requireSession];
