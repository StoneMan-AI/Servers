const User = require('./User');
const Subscription = require('./Subscription');
const UserSubscription = require('./UserSubscription');
const Photo = require('./Photo');
const Task = require('./Task');

// 定义模型关联关系

// User 和 UserSubscription 的关联
User.hasMany(UserSubscription, {
  foreignKey: 'userId',
  as: 'subscriptions'
});

UserSubscription.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// Subscription 和 UserSubscription 的关联
Subscription.hasMany(UserSubscription, {
  foreignKey: 'subscriptionId',
  as: 'userSubscriptions'
});

UserSubscription.belongsTo(Subscription, {
  foreignKey: 'subscriptionId',
  as: 'subscription'
});

// User 和 Photo 的关联
User.hasMany(Photo, {
  foreignKey: 'userId',
  as: 'photos'
});

Photo.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// User 和 Task 的关联
User.hasMany(Task, {
  foreignKey: 'userId',
  as: 'tasks'
});

Task.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// Task 和 Photo 的关联（任务生成的照片）
Task.hasMany(Photo, {
  foreignKey: 'taskId',
  as: 'generatedPhotos'
});

Photo.belongsTo(Task, {
  foreignKey: 'taskId',
  as: 'task'
});

// Photo 自关联（父子照片关系）
Photo.hasMany(Photo, {
  foreignKey: 'parentPhotoId',
  as: 'childPhotos'
});

Photo.belongsTo(Photo, {
  foreignKey: 'parentPhotoId',
  as: 'parentPhoto'
});

// 导出所有模型
module.exports = {
  User,
  Subscription,
  UserSubscription,
  Photo,
  Task
};