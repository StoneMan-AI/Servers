const { sequelize } = require('./connection');
const { Subscription } = require('../models');
const logger = require('../utils/logger');

const subscriptionPlans = [
  {
    name: 'starter',
    displayName: 'Starter',
    description: '适合个人用户的基础方案',
    priceMonthly: 999, // $9.99
    priceYearly: 9999, // $99.99 (约17%折扣)
    features: {
      maxPhotos: 100,
      maxModels: 3,
      maxTasksPerMonth: 50,
      supportedTaskTypes: ['photo_generation', 'background_removal'],
      priorityProcessing: false,
      apiAccess: false
    },
    isActive: true,
    sortOrder: 1
  },
  {
    name: 'pro',
    displayName: 'Pro',
    description: '适合专业用户和小团队',
    priceMonthly: 2999, // $29.99
    priceYearly: 29999, // $299.99 (约17%折扣)
    features: {
      maxPhotos: 500,
      maxModels: 10,
      maxTasksPerMonth: 200,
      supportedTaskTypes: [
        'photo_generation',
        'video_generation',
        'virtual_try_on',
        'background_removal',
        'style_transfer'
      ],
      priorityProcessing: true,
      apiAccess: false
    },
    isActive: true,
    sortOrder: 2
  },
  {
    name: 'premium',
    displayName: 'Premium',
    description: '适合高级用户和中型团队',
    priceMonthly: 5999, // $59.99
    priceYearly: 59999, // $599.99 (约17%折扣)
    features: {
      maxPhotos: 2000,
      maxModels: 25,
      maxTasksPerMonth: 500,
      supportedTaskTypes: [
        'photo_generation',
        'video_generation',
        'virtual_try_on',
        'avatar_creation',
        'background_removal',
        'style_transfer',
        'image_enhancement'
      ],
      priorityProcessing: true,
      apiAccess: true
    },
    isActive: true,
    sortOrder: 3
  },
  {
    name: 'ultra',
    displayName: 'Ultra',
    description: '适合企业用户和大型团队',
    priceMonthly: 9999, // $99.99
    priceYearly: 99999, // $999.99 (约17%折扣)
    features: {
      maxPhotos: -1, // 无限制
      maxModels: -1, // 无限制
      maxTasksPerMonth: -1, // 无限制
      supportedTaskTypes: [
        'photo_generation',
        'video_generation',
        'virtual_try_on',
        'avatar_creation',
        'background_removal',
        'style_transfer',
        'image_enhancement'
      ],
      priorityProcessing: true,
      apiAccess: true
    },
    isActive: true,
    sortOrder: 4
  }
];

async function seed() {
  try {
    logger.info('Starting database seeding...');
    
    // 测试数据库连接
    await sequelize.authenticate();
    logger.info('Database connection established successfully');
    
    // 清空现有订阅方案（仅在开发环境）
    if (process.env.NODE_ENV === 'development') {
      await Subscription.destroy({ where: {}, force: true });
      logger.info('Existing subscription plans cleared');
    }
    
    // 创建订阅方案
    for (const plan of subscriptionPlans) {
      const [subscription, created] = await Subscription.findOrCreate({
        where: { name: plan.name },
        defaults: plan
      });
      
      if (created) {
        logger.info(`Created subscription plan: ${plan.displayName}`);
      } else {
        logger.info(`Subscription plan already exists: ${plan.displayName}`);
      }
    }
    
    logger.info('Database seeding completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Database seeding failed:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件，则执行种子数据
if (require.main === module) {
  seed();
}

module.exports = seed;