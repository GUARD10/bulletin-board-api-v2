import { rateLimit } from "express-rate-limit";
import { json, Router } from "express";

import * as auth from "../controllers/auth.controller";
import { authenticate, verifyAccess } from "../middleware/authenticate";
import { validateBody } from "../middleware/validate";
import { loginBody, refreshBody, registerBody } from "../validators/auth.validator";

export const authRoutes = Router();

authRoutes.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later" },
}));

authRoutes.use(json());

authRoutes.post("/register", validateBody(registerBody), auth.register);
authRoutes.post("/login", validateBody(loginBody), auth.login);
authRoutes.post("/refresh", validateBody(refreshBody), auth.refresh);
authRoutes.post("/logout", verifyAccess, auth.logout);
authRoutes.get("/me", authenticate, auth.me);
