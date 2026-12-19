import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";

function validate(part: "body" | "params" | "query", schema: ZodTypeAny): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[part]);

    if (!result.success) {
      res.status(400).json({ message: "Validation failed", details: result.error.issues });

      return;
    }

    res.locals[part] = result.data;

    next();
  };
}

export const validateBody = (schema: ZodTypeAny) => validate("body", schema);
export const validateParams = (schema: ZodTypeAny) => validate("params", schema);
export const validateQuery = (schema: ZodTypeAny) => validate("query", schema);
