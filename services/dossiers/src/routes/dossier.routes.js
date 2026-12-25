const express = require('express');
const requireRole = require('../middlewares/requireRole');
const requireValidatedPro = require('../middlewares/requireValidatedPro');
const c = require('../controllers/dossier.controller');

const router = express.Router();

router.post('/', requireRole('acheteur'), c.createDossier);
router.get('/me', c.getMyDossiers);
router.get('/awaiting-quotes', requireRole('transitaire'), requireValidatedPro, c.getAwaitingQuotes);
router.patch('/:id/confirm-sale', requireRole('vendeur'), c.confirmSale);
router.patch('/:id/cancel', requireRole('acheteur', 'vendeur'), c.cancelDossier);

module.exports = router;
