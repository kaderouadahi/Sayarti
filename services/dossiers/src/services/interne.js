// Appels aux autres services (routes /internal/, protégées par la clé interne).
const httpError = require('../utils/httpError');

async function appeler(baseUrl, chemin, method, body) {
  let reponse;
  try {
    reponse = await fetch(`${baseUrl}${chemin}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Key': process.env.INTERNAL_KEY,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw httpError(503, 'Service indisponible, réessayez plus tard.');
  }

  const data = await reponse.json().catch(() => ({}));
  if (reponse.ok) return data;
  // 404 et 409 concernent la demande : on les transmet. Le reste est une panne.
  if (reponse.status === 404 || reponse.status === 409) {
    throw httpError(reponse.status, data.message || 'Demande refusée.');
  }
  throw httpError(503, 'Service indisponible, réessayez plus tard.');
}

const vehicule = (id, action) =>
  appeler(process.env.CATALOGUE_URL, `/internal/vehicles/${encodeURIComponent(id)}/${action}`, 'PATCH');

const creerPaiement = (paiement) =>
  appeler(process.env.PAYMENTS_URL, '/internal/payments', 'POST', paiement);

const rembourser = (paiementId) =>
  appeler(process.env.PAYMENTS_URL, `/internal/payments/${encodeURIComponent(paiementId)}/refund`, 'PATCH');

// Une notification ratée ne doit jamais bloquer le dossier.
async function notifier(destinataireId, dossierId, type, message, destinataireRole) {
  try {
    await appeler(process.env.NOTIFICATIONS_URL, '/internal/notifications', 'POST', {
      ...(destinataireRole ? { destinataireRole } : { destinataireId }),
      dossierId: String(dossierId),
      type,
      message,
    });
  } catch (err) {
    console.error(`Notification non envoyée : ${err.message}`);
  }
}

module.exports = {
  reserverVehicule: (id) => vehicule(id, 'reserve'),
  libererVehicule: (id) => vehicule(id, 'release'),
  vendreVehicule: (id) => vehicule(id, 'sold'),
  creerPaiement,
  libererPaiement: (id) => appeler(process.env.PAYMENTS_URL, `/internal/payments/${encodeURIComponent(id)}/release`, 'PATCH'),
  contact: (id) => appeler(process.env.USERS_URL, `/internal/users/${encodeURIComponent(id)}/contact`, 'GET'),
  notifierAdmin: (dossierId, message) => notifier(undefined, dossierId, 'litige', message, 'admin'),
  rembourser,
  notifier,
};
