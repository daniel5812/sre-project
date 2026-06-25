import jwt from 'jsonwebtoken';
import db from './db.js';
import logger from './logger.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const JWT_EXPIRES_IN = '24h';

export async function login(req, res) {
  const { email, password } = req.body;
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;

  // 1. Validate input
  if (!email || !password) {
    logger.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      action: 'login_failed',
      reason: 'missing_credentials',
      email: email || 'not_provided',
      ip
    }));
    return res.status(400).json({
      error: 'Email and password are required'
    });
  }

  try {
    // 2. Find user by email
    const [rows] = await db.execute(
      'SELECT id, email, password FROM users WHERE email = ?',
      [email]
    );

    const user = rows[0];

    // 3. Validate credentials
    if (!user || user.password !== password) {
      logger.warn(JSON.stringify({
        timestamp: new Date().toISOString(),
        action: 'login_failed',
        reason: 'invalid_credentials',
        email,
        userId: user ? user.id : null,
        ip
      }));
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    // 4. Create JWT token
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email
      },
      JWT_SECRET,
      {
        expiresIn: JWT_EXPIRES_IN
      }
    );

    // 5. Store token in database
    await db.execute(
      'INSERT INTO user_tokens (user_id, token) VALUES (?, ?)',
      [user.id, token]
    );

    // 6. Log successful login
    logger.info(JSON.stringify({
      timestamp: new Date().toISOString(),
      userId: user.id,
      email: user.email,
      action: 'login_success',
      ip
    }));

    // 7. Return token to client
    return res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, email: user.email }
    });

  } catch (error) {
    logger.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      action: 'login_error',
      email,
      error: error.message,
      stack: error.stack,
      ip
    }));
    return res.status(500).json({
      error: 'Internal server error'
    });
  }
}

export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;

  // 1. Check Authorization header exists
  if (!authHeader) {
    logger.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      action: 'auth_failed',
      reason: 'missing_auth_header',
      ip
    }));
    return res.status(401).json({
      error: 'Missing Authorization header'
    });
  }

  // 2. Parse Bearer token format
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    logger.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      action: 'auth_failed',
      reason: 'invalid_auth_format',
      ip
    }));
    return res.status(401).json({
      error: 'Invalid Authorization header format. Use: Bearer <token>'
    });
  }

  const token = parts[1];

  try {
    // 3. Verify JWT signature and expiration
    const payload = jwt.verify(token, JWT_SECRET);

    // 4. Check token exists in database
    const [rows] = await db.execute(
      'SELECT user_id FROM user_tokens WHERE user_id = ? AND token = ?',
      [payload.userId, token]
    );

    if (rows.length === 0) {
      logger.warn(JSON.stringify({
        timestamp: new Date().toISOString(),
        action: 'auth_failed',
        reason: 'token_not_found_or_revoked',
        userId: payload.userId,
        email: payload.email,
        ip
      }));
      return res.status(403).json({
        error: 'Token not found or revoked'
      });
    }

    // 5. Attach user info to request
    req.user = {
      id: payload.userId,
      email: payload.email
    };

    logger.info(JSON.stringify({
      timestamp: new Date().toISOString(),
      userId: payload.userId,
      email: payload.email,
      action: 'auth_success',
      ip
    }));

    next();

  } catch (error) {
    const timestamp = new Date().toISOString();

    // 6. Handle JWT errors
    if (error.name === 'TokenExpiredError') {
      logger.warn(JSON.stringify({
        timestamp,
        action: 'auth_failed',
        reason: 'token_expired',
        ip
      }));
      return res.status(401).json({
        error: 'Token expired'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      logger.warn(JSON.stringify({
        timestamp,
        action: 'auth_failed',
        reason: 'invalid_token',
        error: error.message,
        ip
      }));
      return res.status(403).json({
        error: 'Invalid token'
      });
    }

    // 7. Handle unexpected errors
    logger.error(JSON.stringify({
      timestamp,
      action: 'auth_error',
      error: error.message,
      stack: error.stack,
      ip
    }));
    return res.status(500).json({
      error: 'Internal server error'
    });
  }
}
