export const ETAPES = ['reserve','vente_confirmee','transitaire_choisi','expedie','au_port','dedouane','remis'];
export const LIBELLES = {
  reserve:'Réservé', vente_confirmee:'Vente confirmée', transitaire_choisi:'Transitaire choisi',
  expedie:'Expédié', au_port:'Au port', dedouane:'Dédouané', remis:'Remis', litige:'Litige', annule:'Annulé',
};
export const MOTIFS = {
  ne_repond_plus:'Ne répond plus', vehicule_non_conforme:'Véhicule non conforme à l’annonce',
  transitaire_n_avance_pas:'Le transitaire n’avance pas', frais_non_payes:'Frais non payés',
  aucun_devis_exploitable:'Aucun devis exploitable', autre:'Autre',
};
export const DECISIONS = {annulation:'Annulation',remplacement_transitaire:'Remplacement du transitaire',rejet:'Rejet'};
export const ROLES = {acheteur:'Acheteur',vendeur:'Vendeur',transitaire:'Transitaire',admin:'Administrateur'};
export const date = v => v ? new Date(v).toLocaleString('fr-FR') : '—';
export const titreDossier = d => [d.vehicule?.marque,d.vehicule?.modele,d.vehicule?.annee].filter(Boolean).join(' ') || 'Dossier ' + String(d._id).slice(-8);
