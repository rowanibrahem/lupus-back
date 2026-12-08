import { ZodError } from 'zod';
import { ApiError } from '../utils/apiError.js';

/**
 * Validates request parts (body, query, params) against a Zod schema.
 * Supports passing either a schema with { body, query, params } keys or a direct body schema.
 */
export const validate = (schema) => (req, _res, next) => {
  try {
    const hasRequestParts =
      schema.shape &&
      ('body' in schema.shape || 'query' in schema.shape || 'params' in schema.shape);

    if (hasRequestParts) {
      const parsed = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      if (parsed.body !== undefined) req.body = parsed.body;
      if (parsed.query !== undefined) {
        Object.defineProperty(req, 'query', {
          value: parsed.query,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      if (parsed.params !== undefined) req.params = parsed.params;
    } else {
      req.body = schema.parse(req.body);
    }

    return next();
  } catch (error) {
    if (error instanceof ZodError) {
      const formattedErrors = error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', formattedErrors));
    }
    return next(error);
  }
};
