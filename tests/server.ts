import { readFileSync, readdirSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import type { Server } from "node:http";
import { afterAll, beforeAll } from "vitest";
import { setOrigin } from './support';

const database = join(tmpdir(), randomUUID() + ".db");
let server: Server;

beforeAll(async () => {
  process.env.DATABASE_URL = "file:" + database;
  const db = new DatabaseSync(database);
  for (const dir of readdirSync("prisma/migrations").filter(name => /^\d/.test(name)).sort()) {
    db.exec(readFileSync(join("prisma/migrations", dir, "migration.sql"), "utf8"));
  }
  db.close();

  const { app } = await import("../app");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No server port");
  setOrigin("http://127.0.0.1:" + address.port);
});

afterAll(async () => {
  server?.close();
  const { prisma } = await import("../prisma/client");
  await prisma.$disconnect();
  unlinkSync(database);
});

