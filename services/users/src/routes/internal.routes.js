const express = require('express');
const internalAuth = require('../middlewares/internalAuth');
const { getUserContact } = require('../controllers/internal.controller');

const router = express.Router();

router.get('/users/:id/contact', internalAuth, getUserContact);

module.exports = router;
