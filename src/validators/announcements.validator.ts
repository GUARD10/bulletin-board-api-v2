import { z } from "zod";

export const category = z.enum(["sale", "service", "job", "other"]);

export const announcementBody = z.object({
  title: z.string().trim().min(5).max(50),
  description: z.string().trim().min(10),
  price: z.number().finite().positive(),
  category,
}).strict();

export const patchBody = announcementBody.partial().refine(data => Object.keys(data).length > 0, "Provide at least one field");

const positiveInteger = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(2147483647));
export const idParams = z.object({ id: positiveInteger });

export const listQuery = z.object({
  search: z.string().optional(),
  sort: z.enum(["newest", "oldest"]).default("newest"),
  page: positiveInteger.default("1"),
});
