// Seul endroit qui appelle la passerelle.
export const CLE_SESSION = 'sayarti.session';
export const SESSION_EXPIREE = 'Session expirée, reconnectez-vous.';

const MESSAGES = {
  400: 'La demande est invalide.',
  401: 'Vous devez vous connecter.',
  403: 'Vous n’avez pas le droit de faire cette action.',
  404: 'Élément introuvable.',
  409: 'Action impossible dans l’état actuel.',
  422: 'Les informations ne respectent pas les règles.',
  500: 'Le serveur a rencontré une erreur.',
  503: 'Service indisponible, réessayez plus tard.',
};

export class ErreurApi extends Error {
  constructor(statut, message) {
    super(message);
    this.statut = statut;
  }
}

let fermerSession = () => {};
export const surSessionExpiree = (rappel) => {
  fermerSession = rappel;
};

function jetonActuel() {
  try {
    return JSON.parse(localStorage.getItem(CLE_SESSION))?.token;
  } catch {
    return undefined;
  }
}

export async function api(chemin, { methode = 'GET', corps, format = 'json' } = {}) {
  const jeton = jetonActuel();
  const formulaire = corps instanceof FormData;
  const headers = {};
  if (jeton) headers.Authorization = `Bearer ${jeton}`;
  if (corps !== undefined && !formulaire) headers['Content-Type'] = 'application/json';

  let reponse;
  let texte;
  try {
    reponse = await fetch(__URL_PASSERELLE__ + chemin, {
      method: methode,
      headers,
      body: formulaire ? corps : JSON.stringify(corps),
    });
    if (reponse.ok && format === 'blob') return await reponse.blob();
    texte = await reponse.text();
  } catch {
    throw new ErreurApi(0, 'Le serveur ne répond pas. Réessayez dans un instant.');
  }

  let donnees = null;
  let illisible = false;
  try {
    if (texte) donnees = JSON.parse(texte);
  } catch {
    illisible = true;
  }
  if (reponse.ok && !illisible) return donnees;

  let message = donnees?.message || MESSAGES[reponse.status] || 'Une erreur est survenue.';
  // Le 401 de la connexion est un mauvais mot de passe ; celui d'une vieille requête ne ferme pas la session actuelle.
  if (reponse.status === 401 && chemin !== '/auth/login' && jeton) {
    message = SESSION_EXPIREE;
    if (jeton === jetonActuel()) fermerSession();
  }
  throw new ErreurApi(reponse.status, message);
}
