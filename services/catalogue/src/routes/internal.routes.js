const express = require('express');
const internalAuth = require('../middlewares/internalAuth');
const {
    reserveVehicle,
    releaseVehicle,
    markVehicleSold,
} = require('../controllers/internal.controller');

const router = express.Router();

router.use(internalAuth);

router.patch('/vehicles/:id/reserve', reserveVehicle);
router.patch('/vehicles/:id/release', releaseVehicle);
router.patch('/vehicles/:id/sold', markVehicleSold);

module.exports = router;