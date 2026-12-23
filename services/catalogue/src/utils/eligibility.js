const MOTORISATIONS_AUTORISEES = ['essence', 'hybride', 'electrique'];
const MAX_AGE_ANNEES = 3;

function checkEligibility({ motorisation, datePremiereCirculation }) {
    const normalizedMotor =
        typeof motorisation === 'string' ? motorisation.trim().toLowerCase() : '';

    if (normalizedMotor === 'diesel') {
        return { message: 'Les véhicules diesel ne sont pas éligibles.' };
    }

    if (!MOTORISATIONS_AUTORISEES.includes(normalizedMotor)) {
        return { message: 'Motorisation non éligible.' };
    }

    const dateCirculation = new Date(datePremiereCirculation);
    if (!datePremiereCirculation || Number.isNaN(dateCirculation.getTime())) {
        return { message: 'Date de première circulation invalide.' };
    }

    const now = new Date();
    const limitDate = new Date(now);
    limitDate.setFullYear(now.getFullYear() - MAX_AGE_ANNEES);

    if (dateCirculation < limitDate) {
        return {
            message: 'Le véhicule dépasse la limite d’âge autorisée (3 ans maximum).',
        };
    }

    return { eligible: true, normalizedMotor, dateCirculation };
}

module.exports = { checkEligibility };