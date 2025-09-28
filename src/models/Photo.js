const { DataTypes } = require('sequelize');
const { sequelize } = require('../database/connection');

const Photo = sequelize.define('Photo', {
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
  // 文件信息
  filename: {
    type: DataTypes.STRING,
    allowNull: false
  },
  originalName: {
    type: DataTypes.STRING,
    allowNull: false
  },
  mimeType: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      isIn: [['image/jpeg', 'image/png', 'image/webp']]
    }
  },
  size: {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      min: 0
    }
  },
  // 图片尺寸
  width: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  height: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  // 存储信息
  s3Key: {
    type: DataTypes.STRING,
    allowNull: false
  },
  s3Bucket: {
    type: DataTypes.STRING,
    allowNull: false
  },
  url: {
    type: DataTypes.STRING,
    allowNull: false
  },
  // 照片类型
  type: {
    type: DataTypes.ENUM('original', 'generated', 'processed'),
    allowNull: false,
    defaultValue: 'original'
  },
  // 照片分类/标签
  category: {
    type: DataTypes.STRING,
    allowNull: true
  },
  tags: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    allowNull: false,
    defaultValue: []
  },
  // 元数据
  metadata: {
    type: DataTypes.JSONB,
    allowNull: false,
    defaultValue: {}
  },
  // 关联的任务ID（如果是生成的照片）
  taskId: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'tasks',
      key: 'id'
    }
  },
  // 父照片ID（如果是基于其他照片生成的）
  parentPhotoId: {
    type: DataTypes.UUID,
    allowNull: true,
    references: {
      model: 'photos',
      key: 'id'
    }
  },
  // 状态
  status: {
    type: DataTypes.ENUM('uploading', 'processing', 'ready', 'failed', 'deleted'),
    allowNull: false,
    defaultValue: 'uploading'
  },
  // 访问控制
  isPublic: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  // 删除标记（软删除）
  deletedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'photos',
  paranoid: true, // 启用软删除
  indexes: [
    {
      fields: ['user_id']
    },
    {
      fields: ['task_id']
    },
    {
      fields: ['parent_photo_id']
    },
    {
      fields: ['type']
    },
    {
      fields: ['status']
    },
    {
      fields: ['created_at']
    },
    {
      fields: ['tags'],
      using: 'gin'
    }
  ]
});

// 实例方法
Photo.prototype.getSignedUrl = function(expiresIn = 3600) {
  // 这里应该实现 S3 签名 URL 生成逻辑
  // 暂时返回普通 URL
  return this.url;
};

Photo.prototype.getSizeInMB = function() {
  return (this.size / (1024 * 1024)).toFixed(2);
};

Photo.prototype.getAspectRatio = function() {
  if (!this.width || !this.height) return null;
  return this.width / this.height;
};

Photo.prototype.addTag = function(tag) {
  if (!this.tags.includes(tag)) {
    this.tags.push(tag);
  }
};

Photo.prototype.removeTag = function(tag) {
  this.tags = this.tags.filter(t => t !== tag);
};

module.exports = Photo;