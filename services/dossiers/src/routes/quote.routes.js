const express = require('express');
const requireRole = require('../middlewares/requireRole');
const requireValidatedPro = require('../middlewares/requireValidatedPro');
const c = require('../controllers/quote.controller');

const router = express.Router();

router.post('/:id/quotes', requireRole('transitaire'), requireValidatedPro, c.createQuote);
router.get('/:id/quotes', requireRole('acheteur', 'transitaire', 'admin'), requireValidatedPro, c.getQuotes);
router.patch('/:id/quotes/:quoteId/accept', requireRole('acheteur'), c.acceptQuote);

module.exports = router;
