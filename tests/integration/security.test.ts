import { expect, it } from 'vitest';
import '../server';
import { origin } from '../support';

it("serves Swagger with Helmet and allowed CORS headers", async () => {
  const allowed = "http://localhost:3000";
  const response = await fetch(origin + "/api-docs/", { headers: { Origin: allowed } });
  expect(response.headers.get("access-control-allow-origin")).toBe(allowed);
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(await response.text()).toContain("swagger-ui");
});

it("rejects an unlisted origin", async () => {
  const response = await fetch(origin + "/announcements", { headers: { Origin: "https://other.example" } });
  expect(response.status).toBe(403);
  expect(response.headers.has("access-control-allow-origin")).toBe(false);
});

it("allows ten auth requests per IP in 15 minutes and leaves other routes available", async () => {
  for (let i = 0; i < 10; i++) {
    const response = await fetch(origin + "/auth/me");
    expect(response.status).toBe(401);
    expect(response.headers.get("ratelimit-policy")).toBe("10;w=900");
  }
  const blocked = await fetch(origin + "/auth/login", { method: "POST" });
  expect(blocked.status).toBe(429);
  expect(await blocked.json()).toEqual({ message: "Too many requests, please try again later" });
  expect((await fetch(origin + "/announcements/invalid")).status).toBe(400);
});
