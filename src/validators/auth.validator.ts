import { z } from "zod";

export const registerBody = z.object({
  username: z.string().trim().min(3).max(30),
  email: z.string().trim().email(),
  password: z.string().min(6).refine(value => Buffer.byteLength(value) <= 72, "Password exceeds 72 bytes"),
  name: z.string().trim().min(2)
    .refine(value => !/\p{Nd}/u.test(value), "Name must not contain digits")
    .describe("At least 2 characters, without digits"),
}).strict();

export const loginBody = z.object({ username: z.string().trim(), password: z.string() }).strict();
export const refreshBody = z.object({ refreshToken: z.string().min(1) }).strict();
