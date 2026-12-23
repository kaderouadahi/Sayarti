const express = require('express');
const userContext = require('../middlewares/userContext');
const requireRole = require('../middlewares/requireRole');
const requireValidatedPro = require('../middlewares/requireValidatedPro');
const {
    listVehicles,
    listMine,
    getVehicle,
    createVehicle,
    updateVehicle,
    deleteVehicle,
} = require('../controllers/vehicles.controller');

const router = express.Router();

router.get('/', listVehicles);
router.get('/mine', userContext, requireRole('vendeur'), listMine);
router.get('/:id', getVehicle);

router.post(
    '/',
    userContext,
    requireRole('vendeur'),
    requireValidatedPro,
    createVehicle
);
router.put(
    '/:id',
    userContext,
    requireRole('vendeur'),
    requireValidatedPro,
    updateVehicle
);
router.delete(
    '/:id',
    userContext,
    requireRole('vendeur', 'admin'),
    deleteVehicle
);

module.exports = router;