const { DataTypes } = require('sequelize');
const { sequelize } = require('../database/connection');

const Subscription = sequelize.define('Subscription', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      len: [1, 50]
    }
  },
  displayName: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: [1, 100]
    }
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // 价格（以分为单位，避免浮点数精度问题）
  priceMonthly: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 0
    }
  },
  priceYearly: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 0
    }
  },
  // Stripe 产品和价格 ID
  stripeProductId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  stripePriceMonthlyId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  stripePriceYearlyId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  // 功能限制
  features: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {
      maxPhotos: 0,
      maxModels: 0,
      maxTasksPerMonth: 0,
      supportedTaskTypes: [],
      priorityProcessing: false,
      apiAccess: false
    }
  },
  // 方案状态
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  sortOrder: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  tableName: 'subscriptions',
  indexes: [
    {
      unique: true,
      fields: ['name']
    },
    {
      fields: ['is_active', 'sort_order']
    }
  ]
});

// 实例方法
Subscription.prototype.getMonthlyPriceInDollars = function() {
  return this.priceMonthly / 100;
};

Subscription.prototype.getYearlyPriceInDollars = function() {
  return this.priceYearly ? this.priceYearly / 100 : null;
};

Subscription.prototype.getYearlySavings = function() {
  if (!this.priceYearly) return 0;
  const monthlyTotal = this.priceMonthly * 12;
  return (monthlyTotal - this.priceYearly) / 100;
};

module.exports = Subscription;