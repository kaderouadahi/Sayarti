const { createProxyMiddleware } = require('http-proxy-middleware');

const PREFIXES = { auth: 'users', users: 'users', vehicles: 'catalogue', dossiers: 'dossiers', payments: 'payments', notifications: 'notifications' };

// Un proxy par service. Le chemin d'origine (avec sa query) est transmis intact : pas de app.use('/users', …).
module.exports = (services, timeout) => {
  const proxies = {};
  for (const [name, target] of Object.entries(services)) {
    proxies[name] = createProxyMiddleware({
      target,
      proxyTimeout: timeout,
      timeout: timeout + 1000, // plus long que proxyTimeout, sinon la socket est coupée avant la réponse 503
      on: {
        error: (err, req, res) => {
          if (typeof res.writeHead !== 'function' || res.headersSent) return res.destroy?.();
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: 'Service indisponible, réessayez plus tard.' }));
        },
      },
    });
  }
  return (req, res, next) => {
    const prefix = Object.keys(PREFIXES).find((p) => req.cleanPath === `/${p}` || req.cleanPath.startsWith(`/${p}/`));
    if (!prefix) return res.status(404).json({ message: 'Route introuvable.' });
    return proxies[PREFIXES[prefix]](req, res, next);
  };
};
