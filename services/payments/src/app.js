const express = require('express');
const { loadConfig } = require('./config');
const internalKey = require('./internal-key');
const { notFound, errorHandler } = require('./errors');

function createApp({ env = process.env } = {}) {
  const config = loadConfig(env);
  const app = express();
  app.use('/internal', internalKey(config.internalKey));
  app.use(express.json());
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
