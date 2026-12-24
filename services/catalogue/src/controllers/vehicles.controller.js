const Vehicle = require('../models/vehicle.model');
const { checkEligibility } = require('../utils/eligibility');
const REQUIRED_FIELDS = [
    'marque',
    'modele',
    'paysDepart',
    'villeDepart',
    'annee',
    'datePremiereCirculation',
    'kilometrage',
    'prix',
    'motorisation',
];


function findMissingFields(body) {
    return REQUIRED_FIELDS.filter((field) => {
        const value = body[field];
        return (
            value === undefined ||
            value === null ||
            (typeof value === 'string' && value.trim() === '')
        );
    });
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFilters(query) {
    const filter = { statut: 'disponible' };

    if (typeof query.marque === 'string' && query.marque.trim()) {
        filter.marque = new RegExp(`^${escapeRegex(query.marque.trim())}$`, 'i');
    }
    if (typeof query.modele === 'string' && query.modele.trim()) {
        filter.modele = new RegExp(`^${escapeRegex(query.modele.trim())}$`, 'i');
    }
    if (query.annee !== undefined && query.annee !== '') {
        const annee = Number(query.annee);
        if (!Number.isInteger(annee)) {
            const err = new Error('Année invalide.');
            err.status = 400;
            throw err;
        }
        filter.annee = annee;
    }
    if (query.prixMax !== undefined && query.prixMax !== '') {
        const prixMax = Number(query.prixMax);
        if (Number.isNaN(prixMax) || prixMax < 0) {
            const err = new Error('prixMax invalide.');
            err.status = 400;
            throw err;
        }
        filter.prix = { $lte: prixMax };
    }
    if (typeof query.motorisation === 'string' && query.motorisation.trim()) {
        filter.motorisation = query.motorisation.trim().toLowerCase();
    }

    return filter;
}

async function listVehicles(req, res, next) {
    try {
        const filter = buildFilters(req.query);
        const vehicles = await Vehicle.find(filter).sort({ createdAt: -1 }).lean();
        return res.status(200).json(vehicles);
    } catch (err) {
        return next(err);
    }
}

async function listMine(req, res, next) {
    try {
        const vehicles = await Vehicle.find({ vendeurId: req.user.id })
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json(vehicles);
    } catch (err) {
        return next(err);
    }
}

async function getVehicle(req, res, next) {
    try {
        const vehicle = await Vehicle.findById(req.params.id).lean();
        if (!vehicle) {
            return res.status(404).json({ message: 'Véhicule introuvable.' });
        }
        return res.status(200).json(vehicle);
    } catch (err) {
        return next(err);
    }
}

async function createVehicle(req, res, next) {
    try {
        const {
            marque,
            modele,
            paysDepart,
            villeDepart,
            annee,
            datePremiereCirculation,
            kilometrage,
            prix,
            motorisation,
            photos,
        } = req.body || {};

        const body = req.body || {};
        const missing = findMissingFields(body);
        if (missing.length > 0) {
            return res.status(400).json({
                message: `Champs obligatoires manquants : ${missing.join(', ')}.`,
            });
        }

        const eligibility = checkEligibility({ motorisation, datePremiereCirculation });
        if (!eligibility.eligible) {
            return res.status(422).json({ message: eligibility.message });
        }

        const vehicle = await Vehicle.create({
            vendeurId: req.user.id,
            vendeurNom: req.user.nom || 'Vendeur',
            marque,
            modele,
            paysDepart,
            villeDepart,
            annee,
            datePremiereCirculation: eligibility.dateCirculation,
            kilometrage,
            prix,
            motorisation: eligibility.normalizedMotor,
            photos: Array.isArray(photos) ? photos : [],
            statut: 'disponible',
        });

        return res.status(201).json(vehicle);
    } catch (err) {
        return next(err);
    }
}

async function updateVehicle(req, res, next) {
    try {
        const existing = await Vehicle.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ message: 'Véhicule introuvable.' });
        }

        if (existing.vendeurId !== req.user.id) {
            return res.status(403).json({ message: 'Accès refusé : vous n’êtes pas le propriétaire.' });
        }

        if (existing.statut !== 'disponible') {
            return res.status(409).json({ message: 'Ce véhicule est déjà réservé.' });
        }

        const body = req.body || {};
        const missing = findMissingFields(body);
        if (missing.length > 0) {
            return res.status(400).json({
                message: `Champs obligatoires manquants : ${missing.join(', ')}.`,
            });
        }

        const eligibility = checkEligibility({
            motorisation: body.motorisation,
            datePremiereCirculation: body.datePremiereCirculation,
        });
        if (!eligibility.eligible) {
            return res.status(422).json({ message: eligibility.message });
        }

        existing.marque = body.marque;
        existing.modele = body.modele;
        existing.paysDepart = body.paysDepart;
        existing.villeDepart = body.villeDepart;
        existing.annee = body.annee;
        existing.datePremiereCirculation = eligibility.dateCirculation;
        existing.kilometrage = body.kilometrage;
        existing.prix = body.prix;
        existing.motorisation = eligibility.normalizedMotor;
        if (body.photos !== undefined) {
            existing.photos = Array.isArray(body.photos) ? body.photos : [];
        }

        await existing.save();
        return res.status(200).json(existing);
    } catch (err) {
        return next(err);
    }
}

async function deleteVehicle(req, res, next) {
    try {
        const existing = await Vehicle.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ message: 'Véhicule introuvable.' });
        }

        const isOwner = existing.vendeurId === req.user.id;
        const isAdmin = req.user.role === 'admin';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({ message: 'Accès refusé.' });
        }

        if (existing.statut !== 'disponible') {
            return res.status(409).json({ message: 'Ce véhicule est déjà réservé.' });
        }

        await existing.deleteOne();
        return res.status(200).json({ message: 'Véhicule supprimé.' });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    listVehicles,
    listMine,
    getVehicle,
    createVehicle,
    updateVehicle,
    deleteVehicle,
};