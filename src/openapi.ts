import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import { loginBody, refreshBody, registerBody } from "./validators/auth.validator";
import { announcementBody } from "./validators/announcements.validator";

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

registry.registerComponent("securitySchemes", "bearerAuth", { type: "http", scheme: "bearer", bearerFormat: "JWT" });

const security = [{ bearerAuth: [] }];

const user = registry.register("User", z.object({ id: z.number().int(), username: z.string(), email: z.string().email(), name: z.string() }));
const tokens = registry.register("Tokens", z.object({ accessToken: z.string(), refreshToken: z.string() }));
const session = tokens.extend({ user });
const timestamp = z.string().datetime();
const announcement = registry.register("Announcement", announcementBody.extend({
  id: z.number().int(), imageUrl: z.string().url().nullable(), user, createdAt: timestamp, updatedAt: timestamp,
}));
const pagination = z.object({ total: z.number().int(), page: z.number().int(), totalPages: z.number().int(), perPage: z.literal(10) });
const params = z.object({ id: z.number().int().positive() });
const query = z.object({ search: z.string().optional(), sort: z.enum(["newest", "oldest"]).default("newest"), page: z.number().int().positive().default(1) });
const content = (schema: z.ZodTypeAny) => ({ "application/json": { schema } });
const body = (schema: z.ZodTypeAny) => ({ required: true, content: content(schema) });
const withImage = announcementBody.extend({
  image: z.string().openapi({ type: "string", format: "binary", description: "JPEG, PNG or WebP up to 5 MB" }).optional(),
});
const announcementRequest = (patch = false) => ({
  required: true,
  content: {
    "multipart/form-data": { schema: patch ? withImage.partial().openapi({ minProperties: 1 }) : withImage },
    ...content(patch ? announcementBody.partial().openapi({ minProperties: 1 }) : announcementBody),
  },
});
const json = (description: string, schema: z.ZodTypeAny) => ({ description, content: content(schema) });
const error = z.object({ message: z.string() });
const invalid = json("Invalid input", error.extend({ details: z.array(z.object({ message: z.string() })).optional() }));
const unauthorized = json("Invalid credentials or token", error);
const forbidden = json("Access denied", error);
const missing = json("Announcement not found", error);
const limited = json("Too many requests, please try again later", error);
const uploadErrors = { 413: json("Image too large", error), 502: json("Image upload failed", error) };
const empty = { description: "No content" };

registry.registerPath({ method: "post", path: "/auth/register", tags: ["Auth"], summary: "Register a user", request: { body: body(registerBody) },
  responses: { 429: limited, 201: json("Registered", session), 400: invalid, 409: json("Username or email already taken", error) } });

registry.registerPath({ method: "post", path: "/auth/login", tags: ["Auth"], summary: "Sign in", request: { body: body(loginBody) },
  responses: { 429: limited, 200: json("Signed in", session), 400: invalid, 401: unauthorized } });

registry.registerPath({ method: "post", path: "/auth/refresh", tags: ["Auth"], summary: "Rotate refresh token", request: { body: body(refreshBody) },
  responses: { 429: limited, 200: json("New tokens", tokens), 400: invalid, 401: unauthorized } });

registry.registerPath({ method: "post", path: "/auth/logout", tags: ["Auth"], summary: "Revoke refresh token", security,
  responses: { 429: limited, 204: empty, 401: unauthorized } });

registry.registerPath({ method: "get", path: "/auth/me", tags: ["Auth"], summary: "Read current profile", security,
  responses: { 429: limited, 200: json("Profile", user.extend({ createdAt: timestamp })), 401: unauthorized } });

registry.registerPath({ method: "get", path: "/announcements", tags: ["Announcements"], summary: "Search announcements", request: { query },
  responses: { 200: json("Search results", z.object({ data: z.array(announcement), pagination })), 400: invalid } });

registry.registerPath({ method: "get", path: "/announcements/{id}", tags: ["Announcements"], summary: "Read announcement", request: { params },
  responses: { 200: json("Announcement", announcement), 400: invalid, 404: missing } });

registry.registerPath({ method: "post", path: "/announcements", tags: ["Announcements"], summary: "Create announcement", security, request: { body: announcementRequest() },
  responses: { ...uploadErrors, 201: json("Created", announcement), 400: invalid, 401: unauthorized } });

registry.registerPath({ method: "patch", path: "/announcements/{id}", tags: ["Announcements"], summary: "Edit own announcement", security,
  request: { params, body: announcementRequest(true) },
  responses: { ...uploadErrors, 200: json("Updated", announcement), 400: invalid, 401: unauthorized, 403: forbidden, 404: missing } });

registry.registerPath({ method: "delete", path: "/announcements/{id}", tags: ["Announcements"], summary: "Delete own announcement", security, request: { params },
  responses: { 204: empty, 400: invalid, 401: unauthorized, 403: forbidden, 404: missing } });

export const document = new OpenApiGeneratorV3(registry.definitions).generateDocument({
  openapi: "3.0.3", info: { title: "Bulletin Board API", version: "1.0.0" },
});
