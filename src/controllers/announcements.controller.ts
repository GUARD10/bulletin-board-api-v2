import logger from "../logger";
import type { RequestHandler } from "express";
import type { Prisma } from "@prisma/client";
import type { z } from "zod";

import { prisma, publicUser } from "../../prisma/client";
import type { listQuery } from "../validators/announcements.validator";

const fields = {
  id: true, title: true, description: true, price: true, category: true, imageUrl: true,
  createdAt: true, updatedAt: true, user: { select: publicUser },
} as const;

function searchKey(title: string) {
  const chars = Array.from(title.normalize("NFC").toLowerCase());

  return "|" + chars.map(char => char.codePointAt(0)!.toString(16)).join("|") + "|";
}

export const list: RequestHandler = async (_req, res) => {
  const { search, sort, page }: z.infer<typeof listQuery> = res.locals.query;
  const where: Prisma.AnnouncementWhereInput = search ? { searchTitle: { contains: searchKey(search) } } : {};
  const order = sort === "oldest" ? "asc" : "desc";
  const perPage = 10;

  const [data, total] = await prisma.$transaction([
    prisma.announcement.findMany({
      where, select: fields, orderBy: [{ createdAt: order }, { id: order }],
      skip: (page - 1) * perPage, take: perPage,
    }),
    prisma.announcement.count({ where }),
  ]);

  res.json({ data, pagination: { total, page, totalPages: Math.ceil(total / perPage), perPage } });
};

export const detail: RequestHandler = async (_req, res) => {
  const announcement = await prisma.announcement.findUnique({ where: { id: res.locals.params.id }, select: fields });

  if (!announcement) {
    res.status(404).json({ message: "Announcement not found" });

    return;
  }

  res.json(announcement);
};

export const create: RequestHandler = async (req, res) => {
  const data = res.locals.body;
  if (data.imageUrl) logger.info({ userId: req.user!.sub }, "Photo uploaded");
  const result = await prisma.announcement.create({
    data: { ...data, searchTitle: searchKey(data.title), userId: req.user!.sub }, select: fields,
  });

  logger.info({ announcementId: result.id, userId: req.user!.sub }, "Announcement created");
  res.status(201).json(result);
};

export const requireOwner: RequestHandler = async (req, res, next) => {
  const announcement = await prisma.announcement.findUnique({
    where: { id: res.locals.params.id }, select: { userId: true },
  });

  if (!announcement) {
    res.status(404).json({ message: "Announcement not found" });

    return;
  }

  if (announcement.userId !== req.user!.sub) {
    res.status(403).json({ message: "Access denied" });

    return;
  }

  next();
};

export const update: RequestHandler = async (req, res) => {
  const data = res.locals.body;
  if (data.imageUrl) logger.info({ userId: req.user!.sub }, "Photo uploaded");
  const result = await prisma.announcement.update({
    where: { id: res.locals.params.id, userId: req.user!.sub },
    data: { ...data, searchTitle: data.title === undefined ? undefined : searchKey(data.title) },
    select: fields,
  });

  res.json(result);
};

export const remove: RequestHandler = async (req, res) => {
  await prisma.announcement.delete({ where: { id: res.locals.params.id, userId: req.user!.sub } });

  res.status(204).end();
};
