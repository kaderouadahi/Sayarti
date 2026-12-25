const express = require('express');
const requireRole = require('../middlewares/requireRole');
const requireValidatedPro = require('../middlewares/requireValidatedPro');
const c = require('../controllers/quote.controller');

const serialiser = require('../middlewares/serialiserDossier');
const router = express.Router();

router.post('/:id/quotes', requireRole('transitaire'), requireValidatedPro, serialiser(c.createQuote));
router.get('/:id/quotes', requireRole('acheteur', 'transitaire', 'admin'), requireValidatedPro, c.getQuotes);
router.patch('/:id/quotes/:quoteId/accept', requireRole('acheteur'), serialiser(c.acceptQuote));

module.exports = router;
