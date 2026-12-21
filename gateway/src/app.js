const express = require('express');
const { loadConfig } = require('./config');
const cors = require('./cors');
const cleanPath = require('./clean-path');
const blockInternal = require('./block-internal');
const stripHeaders = require('./strip-headers');
const auth = require('./auth');
const proxy = require('./proxy');
const { errorHandler } = require('./errors');

// Ordre FIXE : CORS, chemin nettoyé, blocage /internal, effacement des en-têtes, jeton, proxy.
// INTERDIT : express.json() / express.urlencoded() avant le proxy (les corps doivent passer intacts).
function createApp({ env = process.env, proxyTimeout = 10000 } = {}) {
  const config = loadConfig(env);
  const app = express();
  app.use(cors(config.frontendOrigin));
  app.use(cleanPath);
  app.use(blockInternal);
  app.use(stripHeaders);
  app.use(auth(config.jwtSecret));
  app.use(proxy(config.services, proxyTimeout));
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
