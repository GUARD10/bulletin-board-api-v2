import { Router } from "express";

import * as ads from "../controllers/announcements.controller";
import { authenticate } from "../middleware/authenticate";
import { validateBody, validateParams, validateQuery } from "../middleware/validate";
import { announcementBody, idParams, listQuery, patchBody } from "../validators/announcements.validator";

export const announcementRoutes = Router();
const checkId = validateParams(idParams);

announcementRoutes.get("/", validateQuery(listQuery), ads.list);
announcementRoutes.get("/:id", checkId, ads.detail);
announcementRoutes.post("/", authenticate, validateBody(announcementBody), ads.create);
announcementRoutes.patch("/:id", authenticate, checkId, validateBody(patchBody), ads.requireOwner, ads.update);
announcementRoutes.delete("/:id", authenticate, checkId, ads.requireOwner, ads.remove);
