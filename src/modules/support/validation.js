import { z } from 'zod';

const uuidParamSchema = z.string().uuid('Invalid UUID format');

const supportContentTypeEnum = z.enum(['post', 'discussion', 'story']);
const postVisibilityEnum = z.enum(['public', 'friends']);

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

export const listPostsSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(20),
    type: supportContentTypeEnum.optional(),
    authorId: uuidParamSchema.optional(),
    search: z.string().trim().max(100).optional(),
    featuredOnly: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === 'true')),
    sort: z.enum(['latest', 'mostLiked']).optional().default('latest'),
    friendsOnly: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === 'true')),
  }),
});

export const listPostLikesSchema = z.object({
  params: z.object({
    postId: uuidParamSchema,
  }),
  query: z.object({
    ...buildPaginationQuery(30),
  }),
});

export const listGroupChatMembersSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(30),
    search: z.string().trim().max(100).optional(),
  }),
});

export const postIdParamSchema = z.object({
  params: z.object({
    postId: uuidParamSchema,
  }),
});

export const commentIdParamSchema = z.object({
  params: z.object({
    commentId: uuidParamSchema,
  }),
});

export const postCommentParamsSchema = z.object({
  params: z.object({
    postId: uuidParamSchema,
    commentId: uuidParamSchema,
  }),
});

export const createPostSchema = z.object({
  body: z.object({
    type: supportContentTypeEnum,
    content: z
      .string({
        required_error: 'content is required',
        invalid_type_error: 'content must be a string',
      })
      .trim()
      .min(1, 'Post content cannot be empty')
      .max(3000, 'Post content must not exceed 3000 characters'),
    visibility: postVisibilityEnum.optional().default('public'),
  }),
});

export const updatePostSchema = z.object({
  params: z.object({
    postId: uuidParamSchema,
  }),
  body: z
    .object({
      content: z
        .string({ invalid_type_error: 'content must be a string' })
        .trim()
        .min(1, 'Post content cannot be empty')
        .max(3000, 'Post content must not exceed 3000 characters')
        .optional(),
      visibility: postVisibilityEnum.optional(),
    })
    .refine((data) => data.content !== undefined || data.visibility !== undefined, {
      message: 'At least one field (content or visibility) must be provided',
    }),
});

export const listCommentsSchema = z.object({
  params: z.object({
    postId: uuidParamSchema,
  }),
  query: z.object({
    ...buildPaginationQuery(30),
    order: z.enum(['asc', 'desc']).optional().default('desc'),
  }),
});

export const createCommentSchema = z.object({
  params: z.object({
    postId: uuidParamSchema,
  }),
  body: z.object({
    content: z
      .string({
        required_error: 'content is required',
        invalid_type_error: 'content must be a string',
      })
      .trim()
      .min(1, 'Comment content cannot be empty')
      .max(1500, 'Comment content must not exceed 1500 characters'),
  }),
});

export const listGroupChatMessagesSchema = z.object({
  query: z.object({
    ...buildPaginationQuery(30),
  }),
});

export const sendGroupChatMessageSchema = z.object({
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
