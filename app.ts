import "dotenv/config";
import cors from "cors";
import helmet from "helmet";
import logger, { httpLogger } from "./src/logger";
import express, { type ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import swaggerUi from "swagger-ui-express";

import { document } from "./src/openapi";
import { authRoutes } from "./src/routes/auth.routes";
import { announcementRoutes } from "./src/routes/announcements.routes";

export const app = express();

const allowedOrigins = new Set(process.env.ALLOWED_ORIGINS?.split(",").map(value => value.trim()).filter(Boolean));

app.use(httpLogger);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (origin && !allowedOrigins.has(origin)) {
      callback(Object.assign(new Error("Origin not allowed"), { status: 403 }));
      return;
    }
    callback(null, true);
  },
}));
app.use("/auth", authRoutes);
app.use("/announcements", express.json(), announcementRoutes);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(document));
app.use((_req, res) => { res.status(404).json({ message: "Route not found" }); });

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.type === "entity.parse.failed") {
    res.status(400).json({
      message: "Invalid JSON body",
      details: [{ message: "Check for trailing commas, missing double quotes, or unmatched brackets." }],
    });

    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res.status(409).json({ message: "Username or email already taken" });

      return;
    }

    if (error.code === "P2025") {
      res.status(404).json({ message: "Record not found" });

      return;
    }
  }

  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ message: error.status === 403 ? "Origin not allowed" : "Invalid request" });

    return;
  }

  logger.error({ code: error.code, name: error.name }, "Request failed");

  res.status(500).json({ message: "Internal server error" });
};

app.use(handleError);

if (require.main === module) {
  const port = Number(process.env.PORT ?? 3000);

  app.listen(port, () => logger.info(`Bulletin Board API listening on port ${port}`));
}
