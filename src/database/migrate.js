const { sequelize } = require('./connection');
const models = require('../models');
const logger = require('../utils/logger');

async function migrate() {
  try {
    logger.info('Starting database migration...');
    
    // 测试数据库连接
    await sequelize.authenticate();
    logger.info('Database connection established successfully');
    
    // 同步所有模型
    await sequelize.sync({ force: false, alter: true });
    logger.info('Database models synchronized successfully');
    
    logger.info('Database migration completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Database migration failed:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件，则执行迁移
if (require.main === module) {
  migrate();
}

module.exports = migrate;