import { unlink } from "node:fs/promises";
import type { RequestHandler } from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { announcementBody, patchBody } from "../validators/announcements.validator";
import logger from "../logger";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const receive = multer({
  dest: "uploads/",
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4 },
  fileFilter(_req, file, callback) {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
    }
  },
}).single("image");

export const upload: RequestHandler = (req, res, next) => {
  receive(req, res, async error => {
    if (error) {
      res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400)
        .json({ message: "Expected one JPEG, PNG or WebP image up to 5 MB" });
      return;
    }

    const path = req.file?.path;
    try {
      if (req.is("multipart/form-data") && typeof req.body.price === "string") {
        req.body.price = Number(req.body.price);
      }

      const schema = req.method === "POST" ? announcementBody : path ? announcementBody.partial() : patchBody;
      const result = schema.safeParse(req.body);
      if (!result.success) {
        res.status(400).json({ message: "Validation failed", details: result.error.issues });
        return;
      }

      res.locals.body = result.data;
      if (path) {
        const image = await cloudinary.uploader.upload(path, {
          folder: "announcements", resource_type: "image", allowed_formats: ["jpg", "png", "webp"],
        });
        res.locals.body.imageUrl = image.secure_url;
      }
    } catch {
      logger.error({ userId: req.user?.sub }, "Image upload failed");
      res.status(502).json({ message: "Image upload failed" });
      return;
    } finally {
      if (path) await unlink(path).catch(() => logger.error("Temporary image cleanup failed"));
    }

    next();
  });
};
