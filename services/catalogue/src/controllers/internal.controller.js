// src/controllers/internal.controller.js
const Vehicle = require('../models/vehicle.model');

async function reserveVehicle(req, res, next) {
    try {
        const { id } = req.params;
        const updated = await Vehicle.findOneAndUpdate(
            { _id: id, statut: 'disponible' },
            { $set: { statut: 'reserve' } },
            { new: true }
        ).lean();

        if (!updated) {
            const exists = await Vehicle.exists({ _id: id });
            if (!exists) return res.status(404).json({ message: 'Véhicule introuvable.' });
            return res.status(409).json({ message: 'Véhicule déjà réservé ou indisponible.' });
        }

        return res.status(200).json(updated);
    } catch (err) {
        return next(err);
    }
}

async function releaseVehicle(req, res, next) {
    try {
        const { id } = req.params;
        const updated = await Vehicle.findByIdAndUpdate(
            { _id: id, statut: 'reserve' },
            { $set: { statut: 'disponible' } },
            { new: true }
        ).lean();

        if (!updated) {
            const current = await Vehicle.findById(id).select('statut').lean();
            if (!current) {
                return res.status(404).json({ message: 'Véhicule introuvable.' });
            }
            if (current.statut === 'vendu') {
                return res.status(409).json({
                    message: 'Impossible de libérer un véhicule déjà vendu.',
                });
            }
            return res.status(409).json({
                message: 'Le véhicule n’est pas réservé.',
            });
        }
        return res.status(200).json(updated);
    } catch (err) {
        return next(err);
    }
}

async function markVehicleSold(req, res, next) {
    try {
        const { id } = req.params;
        const updated = await Vehicle.findOneAndUpdate(
            { _id: id, statut: { $in: ['disponible', 'reserve'] } },
            { $set: { statut: 'vendu' } },
            { new: true }
        ).lean();

        if (!updated) {
            const current = await Vehicle.findById(id).select('statut').lean();
            if (!current) {
                return res.status(404).json({ message: 'Véhicule introuvable.' });
            }
            return res.status(409).json({ message: 'Ce véhicule est déjà vendu.' });
        }
        return res.status(200).json(updated);
    } catch (err) {
        return next(err);
    }
}

module.exports = { reserveVehicle, releaseVehicle, markVehicleSold };