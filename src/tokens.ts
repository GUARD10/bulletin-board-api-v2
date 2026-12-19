import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

function configuredSecret(): string {
  if (!process.env.JWT_SECRET) throw new Error("Set JWT_SECRET in .env");

  return process.env.JWT_SECRET;
}

const secret = configuredSecret();

export function issueRefreshToken(userId: number) {
  return jwt.sign({ kind: "refresh" }, secret, { subject: String(userId), expiresIn: "7d", jwtid: randomUUID() });
}

export function issueAccessToken(userId: number, sessionId: number) {
  const subject = String(userId);

  return jwt.sign({ kind: "access", sessionId }, secret, { subject, expiresIn: "15m", jwtid: randomUUID() });
}

export function verifiedPayload(token: string, kind: "access" | "refresh") {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });

    if (typeof payload === "object" && payload.kind === kind && /^[1-9]\d*$/.test(payload.sub ?? "")) {
      return payload;
    }
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) throw error;
  }

  return undefined;
}

export const tokenDigest = (token: string) => createHash("sha256").update(token).digest("hex");
