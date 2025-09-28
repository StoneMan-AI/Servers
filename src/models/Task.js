const { DataTypes } = require('sequelize');
const { sequelize } = require('../database/connection');

const Task = sequelize.define('Task', {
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
  // 任务类型
  type: {
    type: DataTypes.ENUM(
      'photo_generation',    // 照片生成
      'video_generation',    // 视频生成
      'virtual_try_on',      // 虚拟试穿
      'avatar_creation',     // 虚拟形象创建
      'style_transfer',      // 风格转换
      'background_removal',  // 背景移除
      'image_enhancement'    // 图像增强
    ),
    allowNull: false
  },
  // 任务状态
  status: {
    type: DataTypes.ENUM('pending', 'queued', 'processing', 'done', 'failed'),
    allowNull: false,
    defaultValue: 'pending'
  },
  // 任务优先级
  priority: {
    type: DataTypes.ENUM('low', 'normal', 'high', 'urgent'),
    allowNull: false,
    defaultValue: 'normal'
  },
  // 任务参数
  parameters: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {}
  },
  // 输入文件
  inputPhotos: {
    type: DataTypes.ARRAY(DataTypes.UUID),
    allowNull: false,
    defaultValue: []
  },
  // 输出文件
  outputPhotos: {
    type: DataTypes.ARRAY(DataTypes.UUID),
    allowNull: false,
    defaultValue: []
  },
  // 进度信息
  progress: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 100
    }
  },
  progressMessage: {
    type: DataTypes.STRING,
    allowNull: true
  },
  // 时间信息
  startedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  completedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  estimatedDuration: {
    type: DataTypes.INTEGER, // 预估时长（秒）
    allowNull: true
  },
  actualDuration: {
    type: DataTypes.INTEGER, // 实际时长（秒）
    allowNull: true
  },
  // 错误信息
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  errorCode: {
    type: DataTypes.STRING,
    allowNull: true
  },
  // 任务队列信息
  queueJobId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  retryCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  maxRetries: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 3
  },
  // 结果信息
  result: {
    type: DataTypes.JSONB,
    allowNull: true
  },
  // 成本信息
  cost: {
    type: DataTypes.DECIMAL(10, 4),
    allowNull: true
  },
  // 元数据
  metadata: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {}
  }
}, {
  tableName: 'tasks',
  indexes: [
    {
      fields: ['user_id']
    },
    {
      fields: ['status']
    },
    {
      fields: ['type']
    },
    {
      fields: ['priority']
    },
    {
      fields: ['created_at']
    },
    {
      fields: ['queue_job_id']
    },
    {
      fields: ['input_photos'],
      using: 'gin'
    },
    {
      fields: ['output_photos'],
      using: 'gin'
    }
  ]
});

// 实例方法
Task.prototype.isCompleted = function() {
  return ['done', 'failed'].includes(this.status);
};

Task.prototype.isProcessing = function() {
  return ['queued', 'processing'].includes(this.status);
};

Task.prototype.canRetry = function() {
  return this.status === 'failed' && this.retryCount < this.maxRetries;
};

Task.prototype.updateProgress = function(progress, message = null) {
  this.progress = Math.max(0, Math.min(100, progress));
  if (message) {
    this.progressMessage = message;
  }
};

Task.prototype.markAsStarted = function() {
  this.status = 'processing';
  this.startedAt = new Date();
  this.progress = 0;
};

Task.prototype.markAsCompleted = function(result = null) {
  this.status = 'done';
  this.completedAt = new Date();
  this.progress = 100;
  this.progressMessage = 'Task completed successfully';
  
  if (result) {
    this.result = result;
  }
  
  if (this.startedAt) {
    this.actualDuration = Math.floor((this.completedAt - this.startedAt) / 1000);
  }
};

Task.prototype.markAsFailed = function(errorMessage, errorCode = null) {
  this.status = 'failed';
  this.completedAt = new Date();
  this.errorMessage = errorMessage;
  this.errorCode = errorCode;
  
  if (this.startedAt) {
    this.actualDuration = Math.floor((this.completedAt - this.startedAt) / 1000);
  }
};

Task.prototype.incrementRetry = function() {
  this.retryCount += 1;
  this.status = 'pending';
  this.errorMessage = null;
  this.errorCode = null;
  this.progress = 0;
  this.progressMessage = null;
};

Task.prototype.getEstimatedCompletionTime = function() {
  if (!this.estimatedDuration || !this.startedAt) return null;
  
  const elapsed = Math.floor((new Date() - this.startedAt) / 1000);
  const remaining = Math.max(0, this.estimatedDuration - elapsed);
  
  return new Date(Date.now() + remaining * 1000);
};

module.exports = Task;