const express = require('express');
const router = express.Router();

// 上传照片
router.post('/upload', (req, res) => {
  res.json({ message: 'Photo upload endpoint - to be implemented' });
});

// 获取用户照片
router.get('/', (req, res) => {
  res.json({ message: 'Get photos endpoint - to be implemented' });
});

module.exports = router;