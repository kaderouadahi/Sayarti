const express = require('express');
const userContext = require('../middlewares/userContext');
const requireRole = require('../middlewares/requireRole');
const {
  getMe,
  updateMe,
  listUsers,
  updateVerification,
} = require('../controllers/user.controller');

const router = express.Router();

router.get('/me', userContext, getMe);
router.put('/me', userContext, updateMe);
router.get('/', userContext, requireRole('admin'), listUsers);
router.patch('/:id/verification', userContext, requireRole('admin'), updateVerification);

module.exports = router;
