// Faux service pour les tests : répond en JSON ce qu'il a reçu et garde la liste des requêtes.
const http = require('node:http');

// options.status : code imposé ; options.hang : accepte la connexion mais ne répond jamais.
function startFake(options = {}) {
  const received = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const entry = { method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString('base64') };
      received.push(entry);
      if (options.hang) return;
      res.writeHead(options.status || 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(options.status ? { message: `Réponse ${options.status} du service.` } : entry));
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        received,
        close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }),
      })
    )
  );
}

module.exports = { startFake };
