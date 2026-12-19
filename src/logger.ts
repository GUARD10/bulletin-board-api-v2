import pino from "pino";
import { pinoHttp } from "pino-http";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

export const httpLogger = pinoHttp({
  logger,
  serializers: {
    req: ({ id, method, url }) => ({ id, method, path: url.split("?")[0] }),
    res: ({ statusCode }) => ({ statusCode }),
  },
});

export default logger;
