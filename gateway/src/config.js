// Lit la configuration depuis les variables d'environnement.
function loadConfig(env = process.env) {
  if (!env.JWT_SECRET) throw new Error('JWT_SECRET est absent : la passerelle ne peut pas vérifier les jetons.');
  return {
    jwtSecret: env.JWT_SECRET,
    frontendOrigin: env.FRONTEND_ORIGIN,
    services: {
      users: env.USERS_URL,
      catalogue: env.CATALOGUE_URL,
      dossiers: env.DOSSIERS_URL,
      payments: env.PAYMENTS_URL,
      notifications: env.NOTIFICATIONS_URL,
    },
  };
}
module.exports = { loadConfig };
