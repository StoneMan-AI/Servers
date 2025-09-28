const { DataTypes } = require('sequelize');
const { sequelize } = require('../database/connection');

const UserSubscription = sequelize.define('UserSubscription', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  subscriptionId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'subscriptions',
      key: 'id'
    }
  },
  // Stripe 相关字段
  stripeCustomerId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  stripeSubscriptionId: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true
  },
  stripeSessionId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  // 订阅状态
  status: {
    type: DataTypes.ENUM(
      'active',           // 活跃
      'trialing',         // 试用期
      'past_due',         // 逾期
      'canceled',         // 已取消
      'unpaid',           // 未支付
      'incomplete',       // 不完整
      'incomplete_expired' // 不完整已过期
    ),
    allowNull: false,
    defaultValue: 'incomplete'
  },
  // 订阅周期
  billingCycle: {
    type: DataTypes.ENUM('monthly', 'yearly'),
    allowNull: false,
    defaultValue: 'monthly'
  },
  // 时间字段
  startDate: {
    type: DataTypes.DATE,
    allowNull: true
  },
  endDate: {
    type: DataTypes.DATE,
    allowNull: true
  },
  trialEndDate: {
    type: DataTypes.DATE,
    allowNull: true
  },
  canceledAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  // 当前周期的使用额度
  currentPeriodStart: {
    type: DataTypes.DATE,
    allowNull: true
  },
  currentPeriodEnd: {
    type: DataTypes.DATE,
    allowNull: true
  },
  // 使用统计
  usageStats: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {
      photosUsed: 0,
      modelsUsed: 0,
      tasksUsed: 0,
      lastResetDate: null
    }
  },
  // 自动续费
  autoRenew: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }
}, {
  tableName: 'user_subscriptions',
  indexes: [
    {
      unique: true,
      fields: ['user_id', 'status'],
      where: {
        status: ['active', 'trialing']
      }
    },
    {
      unique: true,
      fields: ['stripe_subscription_id']
    },
    {
      fields: ['status']
    },
    {
      fields: ['current_period_end']
    }
  ]
});

// 实例方法
UserSubscription.prototype.isActive = function() {
  return ['active', 'trialing'].includes(this.status);
};

UserSubscription.prototype.isExpired = function() {
  if (!this.endDate) return false;
  return new Date() > this.endDate;
};

UserSubscription.prototype.getDaysRemaining = function() {
  if (!this.endDate) return null;
  const now = new Date();
  const end = new Date(this.endDate);
  const diffTime = end - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

UserSubscription.prototype.resetUsageStats = function() {
  this.usageStats = {
    photosUsed: 0,
    modelsUsed: 0,
    tasksUsed: 0,
    lastResetDate: new Date()
  };
};

UserSubscription.prototype.canUseFeature = function(featureType, subscription) {
  if (!this.isActive()) return false;
  
  const features = subscription.features;
  const usage = this.usageStats;
  
  switch (featureType) {
    case 'photos':
      return features.maxPhotos === -1 || usage.photosUsed < features.maxPhotos;
    case 'models':
      return features.maxModels === -1 || usage.modelsUsed < features.maxModels;
    case 'tasks':
      return features.maxTasksPerMonth === -1 || usage.tasksUsed < features.maxTasksPerMonth;
    default:
      return false;
  }
};

module.exports = UserSubscription;