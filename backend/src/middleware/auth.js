const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const token =
    req.cookies?.access_token ||
    req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'AUTH_REQUIRED', message: 'يرجى تسجيل الدخول' },
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: { code: 'TOKEN_EXPIRED', message: 'انتهت صلاحية الجلسة' },
      });
    }
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'توكن غير صالح' },
    });
  }
}

function optionalAuth(req, res, next) {
  const token =
    req.cookies?.access_token ||
    req.headers.authorization?.split(' ')[1];

  if (token) {
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      // silently ignore invalid tokens for optional auth
    }
  }
  next();
}

function isAdmin(req, res, next) {
  if (!req.user?.is_admin) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'صلاحيات غير كافية' },
    });
  }
  next();
}

module.exports = { authenticate, optionalAuth, isAdmin };
