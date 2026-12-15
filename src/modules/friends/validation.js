import { z } from 'zod';

const uuidParamSchema = z.string().uuid('Invalid UUID format');

const buildPaginationQuery = (defaultLimit = 20) => ({
  page: z.coerce
    .number({ invalid_type_error: 'page must be an integer' })
    .int('page must be an integer')
    .min(1, 'page must be at least 1')
    .optional()
    .default(1),
  limit: z.coerce
    .number({ invalid_type_error: 'limit must be an integer' })
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(100, 'limit must not exceed 100')
    .optional()
    .default(defaultLimit),
});

export const listFriendsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
    search: z.string().trim().max(100).optional(),
  }),
});

export const listSuggestionsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
    search: z.string().trim().max(100).optional(),
  }),
});

export const userIdParamSchema = z.object({
  params: z.object({
    userId: uuidParamSchema,
  }),
});

export const requestIdParamSchema = z.object({
  params: z.object({
    requestId: uuidParamSchema,
  }),
});

export const listFriendMessagesSchema = z.object({
  params: z.object({
    friendUserId: uuidParamSchema,
  }),
  query: z.object({
    ...buildPaginationQuery(30),
  }),
});

export const sendFriendMessageSchema = z.object({
  params: z.object({
    friendUserId: uuidParamSchema,
  }),
  body: z.object({
    text: z
      .string({
        required_error: 'text is required',
        invalid_type_error: 'text must be a string',
      })
      .trim()
      .min(1, 'Message text cannot be empty')
      .max(2000, 'Message text must not exceed 2000 characters'),
  }),
});
