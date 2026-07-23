const { z } = require('zod');

// ─── Auth ───────────────────────────────────────
const registerSchema = z.object({
  email: z.string().email('بريد إلكتروني غير صالح'),
  username: z
    .string()
    .min(3, 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل')
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/, 'أحرف وأرقام و _ فقط'),
  displayName: z.string().min(1, 'الاسم مطلوب').max(100),
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// ─── Video ──────────────────────────────────────
const createVideoSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).default(''),
  category: z.string().max(50).optional(),
  tags: z.array(z.string().max(30)).max(20).default([]),
  visibility: z.enum(['public', 'unlisted', 'private']).default('public'),
  language: z.string().max(10).default('ar'),
});

const updateVideoSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  category: z.string().max(50).optional(),
  tags: z.array(z.string().max(30)).max(20).optional(),
  visibility: z.enum(['public', 'unlisted', 'private']).optional(),
});

// ─── Comment ────────────────────────────────────
const createCommentSchema = z.object({
  content: z.string().min(1, 'التعليق مطلوب').max(5000),
  parentId: z.string().uuid().optional(),
});

// ─── Playlist ───────────────────────────────────
const createPlaylistSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).default(''),
  visibility: z.enum(['public', 'unlisted', 'private']).default('public'),
});

// ─── Channel ────────────────────────────────────
const updateChannelSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(5000).optional(),
});

// ─── Like ───────────────────────────────────────
const toggleLikeSchema = z.object({
  targetType: z.enum(['video', 'comment']),
  targetId: z.string().uuid(),
  type: z.enum(['like', 'dislike']),
});

// ─── Report ─────────────────────────────────────
const createReportSchema = z.object({
  videoId: z.string().uuid().optional(),
  commentId: z.string().uuid().optional(),
  reason: z.string().min(1).max(50),
  details: z.string().max(1000).optional(),
});

// ─── Validate Middleware Factory ────────────────
function validate(schema) {
  return (req, res, next) => {
    try {
      req.validated = schema.parse(req.body);
      next();
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'بيانات غير صالحة',
          details: err.errors,
        },
      });
    }
  };
}

module.exports = {
  validate,
  registerSchema,
  loginSchema,
  createVideoSchema,
  updateVideoSchema,
  createCommentSchema,
  createPlaylistSchema,
  updateChannelSchema,
  toggleLikeSchema,
  createReportSchema,
};
