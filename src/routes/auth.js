const express = require('express');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const authService = require('../services/authService');
const { authenticate } = require('../middleware/auth');
const {
  validateSignup,
  validateLogin,
  validatePasswordResetRequest,
  validatePasswordReset
} = require('../utils/validation');
const logger = require('../utils/logger');

const router = express.Router();

// 配置 Google OAuth 策略
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const result = await authService.googleLogin(profile);
      return done(null, result);
    } catch (error) {
      return done(error, null);
    }
  }));
}

// 用户注册
router.post('/signup', validateSignup, async (req, res, next) => {
  try {
    const result = await authService.signup(req.body);
    
    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: result.user,
        token: result.token
      }
    });
  } catch (error) {
    next(error);
  }
});

// 用户登录
router.post('/login', validateLogin, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    
    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: result.user,
        token: result.token
      }
    });
  } catch (error) {
    next(error);
  }
});

// Google OAuth 登录
router.get('/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

// Google OAuth 回调
router.get('/google/callback',
  passport.authenticate('google', { session: false }),
  (req, res) => {
    const { user, token } = req.user;
    
    // 重定向到前端，携带 token
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    res.redirect(`${frontendUrl}/auth/callback?token=${token}`);
  }
);

// 邮箱验证
router.post('/verify-email', async (req, res, next) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Verification token is required'
      });
    }
    
    const result = await authService.verifyEmail(token);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
});

// 请求密码重置
router.post('/forgot-password', validatePasswordResetRequest, async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await authService.requestPasswordReset(email);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
});

// 重置密码
router.post('/reset-password', validatePasswordReset, async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const result = await authService.resetPassword(token, password);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    next(error);
  }
});

// 获取当前用户信息
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await authService.getUserProfile(req.user.id);
    
    res.json({
      success: true,
      data: {
        user: result.user
      }
    });
  } catch (error) {
    next(error);
  }
});

// 更新用户信息
router.put('/me', authenticate, async (req, res, next) => {
  try {
    const result = await authService.updateUserProfile(req.user.id, req.body);
    
    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: result.user
      }
    });
  } catch (error) {
    next(error);
  }
});

// 登出（客户端处理，服务端只需要返回成功）
router.post('/logout', authenticate, (req, res) => {
  res.json({
    success: true,
    message: 'Logout successful'
  });
});

module.exports = router;