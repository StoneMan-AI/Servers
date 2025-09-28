# AI Photo Studio API 对接文档

## 概述

AI Photo Studio 是一个基于 AI 的照片处理 SaaS 平台，提供用户认证、订阅管理、文件上传和 AI 任务处理等功能。

### 基本信息
- **API 版本**: v1.0.0
- **基础 URL**: `https://api.aiphotostudio.com` (生产环境) / `https://api-test.aiphotostudio.com` (测试环境)
- **协议**: HTTPS
- **数据格式**: JSON
- **字符编码**: UTF-8

## 认证机制

### JWT Token 认证
API 使用 JWT (JSON Web Token) 进行用户认证。

#### 获取 Token
通过登录接口获取 Token：
```http
POST /auth/login
```

#### 使用 Token
在请求头中携带 Token：
```http
Authorization: Bearer <your_jwt_token>
```

#### Token 有效期
- 默认有效期：7天
- Token 过期后需要重新登录获取新 Token

## 通用响应格式

### 成功响应
```json
{
  "success": true,
  "message": "操作成功",
  "data": {
    // 具体数据
  }
}
```

### 错误响应
```json
{
  "success": false,
  "error": "错误信息",
  "code": "ERROR_CODE",
  "details": {
    // 详细错误信息（可选）
  }
}
```

## 错误码说明

| 错误码 | HTTP状态码 | 说明 |
|--------|------------|------|
| VALIDATION_ERROR | 400 | 请求参数验证失败 |
| UNAUTHORIZED | 401 | 未授权访问 |
| FORBIDDEN | 403 | 权限不足 |
| NOT_FOUND | 404 | 资源不存在 |
| CONFLICT | 409 | 资源冲突 |
| RATE_LIMIT_EXCEEDED | 429 | 请求频率超限 |
| INTERNAL_ERROR | 500 | 服务器内部错误 |

## API 接口详情

## 1. 用户认证 (/auth)

### 1.1 用户注册
```http
POST /auth/signup
```

**请求参数:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "张",
  "lastName": "三"
}
```

**响应示例:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "张",
      "lastName": "三",
      "isEmailVerified": false,
      "createdAt": "2024-01-01T00:00:00.000Z"
    },
    "token": "jwt_token_here"
  }
}
```

### 1.2 用户登录
```http
POST /auth/login
```

**请求参数:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**响应示例:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "张",
      "lastName": "三",
      "lastLoginAt": "2024-01-01T00:00:00.000Z"
    },
    "token": "jwt_token_here"
  }
}
```

### 1.3 Google OAuth 登录
```http
GET /auth/google
```
重定向到 Google OAuth 授权页面

```http
GET /auth/google/callback
```
Google OAuth 回调处理，成功后重定向到前端并携带 token

### 1.4 邮箱验证
```http
POST /auth/verify-email
```

**请求参数:**
```json
{
  "token": "email_verification_token"
}
```

### 1.5 请求密码重置
```http
POST /auth/forgot-password
```

**请求参数:**
```json
{
  "email": "user@example.com"
}
```

### 1.6 重置密码
```http
POST /auth/reset-password
```

**请求参数:**
```json
{
  "token": "reset_token",
  "password": "new_password123"
}
```

### 1.7 获取用户信息
```http
GET /auth/me
```
**需要认证**: ✅

**响应示例:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "张",
      "lastName": "三",
      "avatar": "https://example.com/avatar.jpg",
      "isEmailVerified": true
    }
  }
}
```

### 1.8 更新用户信息
```http
PUT /auth/me
```
**需要认证**: ✅

**请求参数:**
```json
{
  "firstName": "新名字",
  "lastName": "新姓氏",
  "avatar": "https://example.com/new-avatar.jpg"
}
```

### 1.9 用户登出
```http
POST /auth/logout
```
**需要认证**: ✅

## 2. 订阅管理 (/subscription)

### 2.1 获取订阅方案
```http
GET /subscription/plans
```

**响应示例:**
```json
{
  "success": true,
  "data": {
    "plans": [
      {
        "id": "uuid",
        "name": "starter",
        "displayName": "Starter",
        "description": "适合个人用户的基础方案",
        "priceMonthly": 999,
        "priceYearly": 9999,
        "features": {
          "maxPhotos": 100,
          "maxModels": 3,
          "maxTasksPerMonth": 50,
          "supportedTaskTypes": ["photo_generation", "background_removal"],
          "priorityProcessing": false,
          "apiAccess": false
        }
      }
    ]
  }
}
```

### 2.2 创建支付订单
```http
POST /subscription/checkout
```
**需要认证**: ✅

**请求参数:**
```json
{
  "planId": "uuid",
  "billingCycle": "monthly", // monthly | yearly
  "successUrl": "https://yourapp.com/success",
  "cancelUrl": "https://yourapp.com/cancel"
}
```

### 2.3 查询订阅状态
```http
GET /subscription/status
```
**需要认证**: ✅

**响应示例:**
```json
{
  "success": true,
  "data": {
    "subscription": {
      "id": "uuid",
      "status": "active",
      "planName": "Pro",
      "billingCycle": "monthly",
      "currentPeriodStart": "2024-01-01T00:00:00.000Z",
      "currentPeriodEnd": "2024-02-01T00:00:00.000Z",
      "usageStats": {
        "photosUsed": 25,
        "modelsUsed": 2,
        "tasksUsed": 15
      }
    }
  }
}
```

### 2.4 Stripe Webhook
```http
POST /subscription/webhook
```
处理 Stripe 支付回调

## 3. 照片管理 (/photos)

### 3.1 上传照片
```http
POST /photos/upload
```
**需要认证**: ✅
**Content-Type**: `multipart/form-data`

**请求参数:**
- `file`: 图片文件 (支持 JPEG, PNG, WebP)
- `category`: 照片分类 (可选)
- `tags`: 标签数组 (可选)

**响应示例:**
```json
{
  "success": true,
  "message": "Photo uploaded successfully",
  "data": {
    "photo": {
      "id": "uuid",
      "filename": "photo_123.jpg",
      "originalName": "my-photo.jpg",
      "url": "https://cdn.example.com/photos/photo_123.jpg",
      "size": 1024000,
      "width": 1920,
      "height": 1080,
      "type": "original",
      "status": "ready"
    }
  }
}
```

### 3.2 获取用户照片列表
```http
GET /photos?page=1&limit=20&category=portrait&type=original
```
**需要认证**: ✅

**查询参数:**
- `page`: 页码 (默认: 1)
- `limit`: 每页数量 (默认: 20, 最大: 100)
- `category`: 照片分类过滤
- `type`: 照片类型过滤 (original, generated, processed)

**响应示例:**
```json
{
  "success": true,
  "data": {
    "photos": [
      {
        "id": "uuid",
        "filename": "photo_123.jpg",
        "url": "https://cdn.example.com/photos/photo_123.jpg",
        "type": "original",
        "createdAt": "2024-01-01T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "totalPages": 5
    }
  }
}
```

## 4. 任务管理 (/tasks)

### 4.1 创建任务
```http
POST /tasks
```
**需要认证**: ✅

**请求参数:**
```json
{
  "type": "photo_generation",
  "parameters": {
    "prompt": "一只可爱的小猫",
    "style": "realistic",
    "size": "1024x1024"
  },
  "inputPhotos": ["photo_uuid_1", "photo_uuid_2"],
  "priority": "normal"
}
```

**响应示例:**
```json
{
  "success": true,
  "message": "Task created successfully",
  "data": {
    "task": {
      "id": "uuid",
      "type": "photo_generation",
      "status": "pending",
      "priority": "normal",
      "progress": 0,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "estimatedDuration": 300
    }
  }
}
```

### 4.2 查询任务状态
```http
GET /tasks/{taskId}
```
**需要认证**: ✅

**响应示例:**
```json
{
  "success": true,
  "data": {
    "task": {
      "id": "uuid",
      "type": "photo_generation",
      "status": "processing",
      "priority": "normal",
      "progress": 75,
      "progressMessage": "正在生成图像...",
      "outputPhotos": ["generated_photo_uuid"],
      "createdAt": "2024-01-01T00:00:00.000Z",
      "startedAt": "2024-01-01T00:01:00.000Z",
      "estimatedDuration": 300
    }
  }
}
```

## 5. 健康检查

### 5.1 服务状态检查
```http
GET /health
```

**响应示例:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": {
    "database": "connected",
    "redis": "connected",
    "storage": "connected"
  }
}
```

## 速率限制

- **全局限制**: 每个 IP 每 15 分钟最多 100 个请求
- **认证接口**: 每个 IP 每小时最多 10 次登录尝试
- **文件上传**: 每个用户每分钟最多 5 次上传

## SDK 示例

### JavaScript/Node.js
```javascript
const axios = require('axios');

class AIPhotoStudioAPI {
  constructor(baseURL, token) {
    this.client = axios.create({
      baseURL,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
  }

  async login(email, password) {
    const response = await this.client.post('/auth/login', {
      email,
      password
    });
    return response.data;
  }

  async uploadPhoto(file, category, tags) {
    const formData = new FormData();
    formData.append('file', file);
    if (category) formData.append('category', category);
    if (tags) formData.append('tags', JSON.stringify(tags));

    const response = await this.client.post('/photos/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  }

  async createTask(type, parameters, inputPhotos) {
    const response = await this.client.post('/tasks', {
      type,
      parameters,
      inputPhotos
    });
    return response.data;
  }
}

// 使用示例
const api = new AIPhotoStudioAPI('https://api.aiphotostudio.com', 'your_token');
```

### Python
```python
import requests
import json

class AIPhotoStudioAPI:
    def __init__(self, base_url, token):
        self.base_url = base_url
        self.headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }

    def login(self, email, password):
        response = requests.post(
            f'{self.base_url}/auth/login',
            json={'email': email, 'password': password}
        )
        return response.json()

    def upload_photo(self, file_path, category=None, tags=None):
        files = {'file': open(file_path, 'rb')}
        data = {}
        if category:
            data['category'] = category
        if tags:
            data['tags'] = json.dumps(tags)
        
        response = requests.post(
            f'{self.base_url}/photos/upload',
            files=files,
            data=data,
            headers={'Authorization': self.headers['Authorization']}
        )
        return response.json()

# 使用示例
api = AIPhotoStudioAPI('https://api.aiphotostudio.com', 'your_token')
```

## 常见问题

### Q: Token 过期了怎么办？
A: 当收到 401 错误时，需要重新调用登录接口获取新的 Token。

### Q: 文件上传有什么限制？
A: 
- 支持格式：JPEG, PNG, WebP
- 最大文件大小：10MB
- 每分钟最多上传 5 个文件

### Q: 任务处理需要多长时间？
A: 根据任务类型和复杂度，通常在 30 秒到 5 分钟之间。可以通过轮询任务状态接口获取进度。

### Q: 如何处理并发请求？
A: API 支持并发请求，但请注意速率限制。建议实现指数退避重试机制。

## 联系支持

如有技术问题，请联系：
- 邮箱：dev-support@aiphotostudio.com
- 技术文档：https://docs.aiphotostudio.com
- GitHub Issues：https://github.com/aiphotostudio/api-issues