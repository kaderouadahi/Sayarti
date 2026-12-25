export const LIBELLES_STATUT = {
  reserve: 'Réservé',
  vente_confirmee: 'Vente confirmée',
  transitaire_choisi: 'Transitaire choisi',
  expedie: 'Expédié',
  au_port: 'Au port',
  dedouane: 'Dédouané',
  remis: 'Remis',
  litige: 'Litige',
  annule: 'Annulé',
};

export const LIBELLES_STATUT_DEVIS = {
  en_attente: 'En attente',
  accepte: 'Accepté',
  refuse: 'Refusé',
  expire: 'Expiré',
  retire: 'Retiré',
};

export const LIBELLES_MODE = {
  roulier: 'Roulier',
  conteneur: 'Conteneur',
};

const FORMATEUR_EUR = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const FORMATEUR_DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formaterPrix(montant) {
  return typeof montant === 'number' && Number.isFinite(montant)
    ? FORMATEUR_EUR.format(montant)
    : '—';
}

export function formaterDate(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? '—' : FORMATEUR_DATE.format(date);
}

export function titreVehicule(dossier) {
  const v = dossier?.vehicule;
  if (!v) return 'Véhicule';
  const titre = [v.marque, v.modele].filter(Boolean).join(' ');
  return v.annee ? `${titre} (${v.annee})` : titre || 'Véhicule';
}

export function lieuVehicule(dossier) {
  const v = dossier?.vehicule;
  if (!v) return '—';
  return [v.villeDepart, v.paysDepart].filter(Boolean).join(', ') || '—';
}
