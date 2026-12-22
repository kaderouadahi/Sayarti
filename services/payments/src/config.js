// Lit la configuration depuis les variables d'environnement.
function loadConfig(env = process.env) {
  const read = (name) => {
    if (!env[name]) throw new Error(`Variable d'environnement manquante ou vide : ${name}.`);
    return env[name];
  };
  return {
    port: read('PAYMENTS_PORT'),
    mongoUri: read('MONGO_URI'),
    dbName: read('PAYMENTS_DB'),
    internalKey: read('INTERNAL_KEY'),
  };
}
module.exports = { loadConfig };
