const express = require('express');
const { loadConfig } = require('./config');
const internalKey = require('./internal-key');
const userContext = require('./user-context');
const internalRoutes = require('./routes/internal.routes');
const paymentsRoutes = require('./routes/payments.routes');
const { notFound, errorHandler } = require('./errors');

function createApp({ env = process.env } = {}) {
  const config = loadConfig(env);
  const app = express();
  app.use('/internal', internalKey(config.internalKey));
  app.use(express.json());
  app.use('/internal', internalRoutes);
  app.use('/payments', userContext, paymentsRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
