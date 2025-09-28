const jwt = require('jsonwebtoken');
const logger = require('./logger');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}

/**
 * 生成 JWT Token
 * @param {Object} payload - Token 载荷
 * @param {string} expiresIn - 过期时间
 * @returns {string} JWT Token
 */
const generateToken = (payload, expiresIn = JWT_EXPIRES_IN) => {
  try {
    return jwt.sign(payload, JWT_SECRET, { expiresIn });
  } catch (error) {
    logger.error('Error generating JWT token:', error);
    throw new Error('Token generation failed');
  }
};

/**
 * 验证 JWT Token
 * @param {string} token - JWT Token
 * @returns {Object} 解码后的载荷
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    logger.error('Error verifying JWT token:', error);
    throw error;
  }
};

/**
 * 解码 JWT Token（不验证签名）
 * @param {string} token - JWT Token
 * @returns {Object} 解码后的载荷
 */
const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (error) {
    logger.error('Error decoding JWT token:', error);
    throw new Error('Token decode failed');
  }
};

/**
 * 生成用户认证 Token
 * @param {Object} user - 用户对象
 * @returns {string} JWT Token
 */
const generateAuthToken = (user) => {
  const payload = {
    userId: user.id,
    email: user.email,
    type: 'auth'
  };
  
  return generateToken(payload);
};

/**
 * 生成邮箱验证 Token
 * @param {Object} user - 用户对象
 * @returns {string} JWT Token
 */
const generateEmailVerificationToken = (user) => {
  const payload = {
    userId: user.id,
    email: user.email,
    type: 'email_verification'
  };
  
  return generateToken(payload, '24h');
};

/**
 * 生成密码重置 Token
 * @param {Object} user - 用户对象
 * @returns {string} JWT Token
 */
const generatePasswordResetToken = (user) => {
  const payload = {
    userId: user.id,
    email: user.email,
    type: 'password_reset'
  };
  
  return generateToken(payload, '1h');
};

module.exports = {
  generateToken,
  verifyToken,
  decodeToken,
  generateAuthToken,
  generateEmailVerificationToken,
  generatePasswordResetToken
};