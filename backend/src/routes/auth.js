const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, transaction } = require('../db/pool');
const { validate, registerSchema, loginSchema } = require('../validators');

const router = require('express').Router();

// ─── Helper: Generate Tokens ─────────────────────
function generateTokens(user) {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRY || '15m' }
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
  );

  return { accessToken, refreshToken };
}

// ─── POST /api/auth/register ─────────────────────
router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { email, username, displayName, password } = req.validated;

    // Check if user exists
    const existing = await query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email, username]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'USER_EXISTS', message: 'البريد الإلكتروني أو اسم المستخدم مستخدم بالفعل' },
      });
    }

    const result = await transaction(async (client) => {
      // Create user
      const passwordHash = await bcrypt.hash(password, 12);
      const userRes = await client.query(
        `INSERT INTO users (email, username, display_name, password_hash)
         VALUES ($1, $2, $3, $4) RETURNING id, email, username, display_name, avatar_url, created_at`,
        [email, username, displayName, passwordHash]
      );
      const user = userRes.rows[0];

      // Create channel automatically
      const handle = username.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      await client.query(
        `INSERT INTO channels (user_id, name, handle, description)
         VALUES ($1, $2, $3, $4)`,
        [user.id, displayName, handle, `${displayName}'s channel`]
      );

      return user;
    });

    const tokens = generateTokens(result);

    // Set refresh token cookie
    res.cookie('refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      success: true,
      data: {
        user: result,
        accessToken: tokens.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/login ────────────────────────
router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.validated;

    const result = await query(
      'SELECT id, email, username, display_name, password_hash, avatar_url FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'بريد إلكتروني أو كلمة مرور غير صحيحة' },
      });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'بريد إلكتروني أو كلمة مرور غير صحيحة' },
      });
    }

    const tokens = generateTokens(user);
    delete user.password_hash;

    res.cookie('refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      data: { user, accessToken: tokens.accessToken },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/refresh ──────────────────────
router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        error: { code: 'NO_REFRESH_TOKEN', message: 'يرجى تسجيل الدخول' },
      });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const result = await query(
      'SELECT id, email, username, display_name, avatar_url FROM users WHERE id = $1',
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'المستخدم غير موجود' },
      });
    }

    const tokens = generateTokens(result.rows[0]);

    res.cookie('refresh_token', tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      data: { accessToken: tokens.accessToken },
    });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_REFRESH_TOKEN', message: 'يرجى تسجيل الدخول مجددًا' },
      });
    }
    next(err);
  }
});

// ─── POST /api/auth/logout ───────────────────────
router.post('/logout', (req, res) => {
  res.clearCookie('refresh_token');
  res.json({ success: true, data: { message: 'تم تسجيل الخروج' } });
});

module.exports = router;
