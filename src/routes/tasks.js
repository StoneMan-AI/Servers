const express = require('express');
const router = express.Router();

// 创建任务
router.post('/', (req, res) => {
  res.json({ message: 'Create task endpoint - to be implemented' });
});

// 查询任务状态
router.get('/:taskId', (req, res) => {
  res.json({ message: 'Get task status endpoint - to be implemented' });
});

module.exports = router;