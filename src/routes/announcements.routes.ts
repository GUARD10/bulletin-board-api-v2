import { upload } from "../middleware/upload";
import { Router } from "express";

import * as ads from "../controllers/announcements.controller";
import { authenticate } from "../middleware/authenticate";
import { validateParams, validateQuery } from "../middleware/validate";
import { idParams, listQuery } from "../validators/announcements.validator";

export const announcementRoutes = Router();
const checkId = validateParams(idParams);

announcementRoutes.get("/", validateQuery(listQuery), ads.list);
announcementRoutes.get("/:id", checkId, ads.detail);
announcementRoutes.post("/", authenticate, upload, ads.create);
announcementRoutes.patch("/:id", authenticate, checkId, ads.requireOwner, upload, ads.update);
announcementRoutes.delete("/:id", authenticate, checkId, ads.requireOwner, ads.remove);
