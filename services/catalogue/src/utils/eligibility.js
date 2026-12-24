const MOTORISATIONS_AUTORISEES = ['essence', 'hybride', 'electrique'];
const MAX_AGE_ANNEES = 3;

function checkEligibility({ motorisation, datePremiereCirculation }) {

    const normalizedMotor =
        typeof motorisation === 'string' ? motorisation.trim().toLowerCase() : '';

    if (normalizedMotor === 'diesel') {
        return { eligible: false, message: 'Les véhicules diesel ne sont pas éligibles.' };
    }

    if (!MOTORISATIONS_AUTORISEES.includes(normalizedMotor)) {
        return { eligible: false, message: 'Motorisation non éligible.' };
    }

    const dateCirculation = new Date(datePremiereCirculation);
    if (!datePremiereCirculation || Number.isNaN(dateCirculation.getTime())) {
        return { eligible: false, message: 'Date de première circulation invalide.' };
    }

    const now = new Date();
    if (dateCirculation > now) {
        return {
            eligible: false, message: 'La date de première circulation ne peut pas être dans le futur.',
        };
    }

    const limitDate = new Date(now);
    limitDate.setFullYear(now.getFullYear() - MAX_AGE_ANNEES);

    if (dateCirculation < limitDate) {
        return {
            eligible: false, message: 'Le véhicule dépasse la limite d’âge autorisée (3 ans maximum).',
        };
    }

    return { eligible: true, normalizedMotor, dateCirculation };
}

module.exports = { checkEligibility };