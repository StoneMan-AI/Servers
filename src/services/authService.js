const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { generateAuthToken, generateEmailVerificationToken, generatePasswordResetToken } = require('../utils/jwt');
const logger = require('../utils/logger');

class AuthService {
  /**
   * 用户注册
   * @param {Object} userData - 用户数据
   * @returns {Object} 注册结果
   */
  async signup(userData) {
    const { email, password, firstName, lastName } = userData;
    
    try {
      // 检查用户是否已存在
      const existingUser = await User.findOne({ where: { email } });
      if (existingUser) {
        throw new Error('User with this email already exists');
      }
      
      // 创建新用户
      const user = await User.create({
        email,
        password,
        firstName,
        lastName,
        provider: 'local'
      });
      
      // 生成认证 Token
      const token = generateAuthToken(user);
      
      // 生成邮箱验证 Token
      const emailVerificationToken = generateEmailVerificationToken(user);
      
      // 更新用户的邮箱验证 Token
      await user.update({ emailVerificationToken });
      
      logger.info(`New user registered: ${email}`);
      
      return {
        success: true,
        user: user.toJSON(),
        token,
        emailVerificationToken
      };
    } catch (error) {
      logger.error('Signup error:', error);
      throw error;
    }
  }
  
  /**
   * 用户登录
   * @param {string} email - 邮箱
   * @param {string} password - 密码
   * @returns {Object} 登录结果
   */
  async login(email, password) {
    try {
      // 查找用户
      const user = await User.findOne({ 
        where: { email, status: 'active' }
      });
      
      if (!user) {
        throw new Error('Invalid email or password');
      }
      
      // 验证密码
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        throw new Error('Invalid email or password');
      }
      
      // 更新最后登录时间
      await user.update({ lastLoginAt: new Date() });
      
      // 生成认证 Token
      const token = generateAuthToken(user);
      
      logger.info(`User logged in: ${email}`);
      
      return {
        success: true,
        user: user.toJSON(),
        token
      };
    } catch (error) {
      logger.error('Login error:', error);
      throw error;
    }
  }
  
  /**
   * Google OAuth 登录
   * @param {Object} googleProfile - Google 用户信息
   * @returns {Object} 登录结果
   */
  async googleLogin(googleProfile) {
    const { id: googleId, emails, name, photos } = googleProfile;
    const email = emails[0].value;
    const firstName = name.givenName;
    const lastName = name.familyName;
    const avatar = photos && photos[0] ? photos[0].value : null;
    
    try {
      // 查找或创建用户
      let user = await User.findOne({
        where: {
          $or: [
            { googleId },
            { email }
          ]
        }
      });
      
      if (user) {
        // 用户已存在，更新 Google ID 和头像
        if (!user.googleId) {
          await user.update({ 
            googleId,
            avatar,
            isEmailVerified: true,
            lastLoginAt: new Date()
          });
        } else {
          await user.update({ 
            avatar,
            lastLoginAt: new Date()
          });
        }
      } else {
        // 创建新用户
        user = await User.create({
          email,
          firstName,
          lastName,
          googleId,
          avatar,
          provider: 'google',
          isEmailVerified: true,
          lastLoginAt: new Date()
        });
      }
      
      // 生成认证 Token
      const token = generateAuthToken(user);
      
      logger.info(`User logged in via Google: ${email}`);
      
      return {
        success: true,
        user: user.toJSON(),
        token
      };
    } catch (error) {
      logger.error('Google login error:', error);
      throw error;
    }
  }
  
  /**
   * 验证邮箱
   * @param {string} token - 邮箱验证 Token
   * @returns {Object} 验证结果
   */
  async verifyEmail(token) {
    try {
      const user = await User.findOne({
        where: { emailVerificationToken: token }
      });
      
      if (!user) {
        throw new Error('Invalid or expired verification token');
      }
      
      // 更新用户状态
      await user.update({
        isEmailVerified: true,
        emailVerificationToken: null
      });
      
      logger.info(`Email verified for user: ${user.email}`);
      
      return {
        success: true,
        message: 'Email verified successfully'
      };
    } catch (error) {
      logger.error('Email verification error:', error);
      throw error;
    }
  }
  
  /**
   * 请求密码重置
   * @param {string} email - 邮箱
   * @returns {Object} 重置结果
   */
  async requestPasswordReset(email) {
    try {
      const user = await User.findOne({
        where: { email, status: 'active' }
      });
      
      if (!user) {
        // 为了安全，即使用户不存在也返回成功
        return {
          success: true,
          message: 'If the email exists, a password reset link has been sent'
        };
      }
      
      // 生成密码重置 Token
      const resetToken = generatePasswordResetToken(user);
      const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1小时后过期
      
      // 更新用户的重置 Token
      await user.update({
        passwordResetToken: resetToken,
        passwordResetExpires: resetExpires
      });
      
      logger.info(`Password reset requested for user: ${email}`);
      
      return {
        success: true,
        message: 'Password reset link has been sent to your email',
        resetToken // 在实际应用中，这应该通过邮件发送，而不是直接返回
      };
    } catch (error) {
      logger.error('Password reset request error:', error);
      throw error;
    }
  }
  
  /**
   * 重置密码
   * @param {string} token - 重置 Token
   * @param {string} newPassword - 新密码
   * @returns {Object} 重置结果
   */
  async resetPassword(token, newPassword) {
    try {
      const user = await User.findOne({
        where: {
          passwordResetToken: token,
          passwordResetExpires: {
            $gt: new Date()
          }
        }
      });
      
      if (!user) {
        throw new Error('Invalid or expired reset token');
      }
      
      // 更新密码
      await user.update({
        password: newPassword,
        passwordResetToken: null,
        passwordResetExpires: null
      });
      
      logger.info(`Password reset for user: ${user.email}`);
      
      return {
        success: true,
        message: 'Password has been reset successfully'
      };
    } catch (error) {
      logger.error('Password reset error:', error);
      throw error;
    }
  }
  
  /**
   * 获取用户信息
   * @param {string} userId - 用户 ID
   * @returns {Object} 用户信息
   */
  async getUserProfile(userId) {
    try {
      const user = await User.findByPk(userId, {
        attributes: { exclude: ['password'] }
      });
      
      if (!user) {
        throw new Error('User not found');
      }
      
      return {
        success: true,
        user: user.toJSON()
      };
    } catch (error) {
      logger.error('Get user profile error:', error);
      throw error;
    }
  }
  
  /**
   * 更新用户信息
   * @param {string} userId - 用户 ID
   * @param {Object} updateData - 更新数据
   * @returns {Object} 更新结果
   */
  async updateUserProfile(userId, updateData) {
    try {
      const user = await User.findByPk(userId);
      
      if (!user) {
        throw new Error('User not found');
      }
      
      // 只允许更新特定字段
      const allowedFields = ['firstName', 'lastName', 'avatar'];
      const filteredData = {};
      
      for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
          filteredData[field] = updateData[field];
        }
      }
      
      await user.update(filteredData);
      
      logger.info(`User profile updated: ${user.email}`);
      
      return {
        success: true,
        user: user.toJSON()
      };
    } catch (error) {
      logger.error('Update user profile error:', error);
      throw error;
    }
  }
}

module.exports = new AuthService();