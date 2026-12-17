import { z } from 'zod';

export const registerDeviceTokenSchema = z.object({
  body: z.object({
    token: z.string().trim().min(10, 'Device token must be at least 10 characters'),
    platform: z.enum(['android', 'ios', 'web']).optional().default('android'),
  }),
});

export const unregisterDeviceTokenSchema = z.object({
  body: z.object({
    token: z.string().trim().min(10, 'Device token must be at least 10 characters'),
  }),
});

export const listNotificationsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    unreadOnly: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  }),
});

export const notificationIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid notification id'),
  }),
});
