import { Router } from "express";

import * as auth from "../controllers/auth.controller";
import { authenticate, verifyAccess } from "../middleware/authenticate";
import { validateBody } from "../middleware/validate";
import { loginBody, refreshBody, registerBody } from "../validators/auth.validator";

export const authRoutes = Router();

authRoutes.post("/register", validateBody(registerBody), auth.register);
authRoutes.post("/login", validateBody(loginBody), auth.login);
authRoutes.post("/refresh", validateBody(refreshBody), auth.refresh);
authRoutes.post("/logout", verifyAccess, auth.logout);
authRoutes.get("/me", authenticate, auth.me);
