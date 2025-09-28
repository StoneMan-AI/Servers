const express = require('express');
const router = express.Router();

// 获取订阅方案
router.get('/plans', (req, res) => {
  res.json({ message: 'Subscription plans endpoint - to be implemented' });
});

// 创建支付订单
router.post('/checkout', (req, res) => {
  res.json({ message: 'Checkout endpoint - to be implemented' });
});

// Stripe 回调
router.post('/webhook', (req, res) => {
  res.json({ message: 'Stripe webhook endpoint - to be implemented' });
});

// 查询订阅状态
router.get('/status', (req, res) => {
  res.json({ message: 'Subscription status endpoint - to be implemented' });
});

module.exports = router;