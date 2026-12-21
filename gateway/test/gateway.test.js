const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const express = require('express');
const jwt = require('jsonwebtoken');
const { startFake } = require('./fake-service');
const { createApp } = require('../src/app');
const { errorHandler } = require('../src/errors');

const SECRET = 'secret-de-test';
const ORIGIN = 'http://localhost:5173';
const PREFIXES = { auth: 'users', users: 'users', vehicles: 'catalogue', dossiers: 'dossiers', payments: 'payments', notifications: 'notifications' };
const FORBIDDEN = "Cette route n'est pas accessible depuis l'extérieur.";

const closers = [];
function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      closers.push(() => new Promise((r) => { server.closeAllConnections(); server.close(r); }));
      resolve(server.address().port);
    });
  });
}
async function startGateway(urls, proxyTimeout = 2000) {
  const env = {
    JWT_SECRET: SECRET, FRONTEND_ORIGIN: ORIGIN,
    USERS_URL: urls.users, CATALOGUE_URL: urls.catalogue, DOSSIERS_URL: urls.dossiers,
    PAYMENTS_URL: urls.payments, NOTIFICATIONS_URL: urls.notifications,
  };
  return listen(createApp({ env, proxyTimeout }));
}
// Requête avec le chemin brut (fetch résoudrait les « .. » avant l'envoi).
function raw(port, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString();
        let json; try { json = JSON.parse(text); } catch { /* texte brut */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
}
const bearer = (claims = {}, opts = {}) => ({
  authorization: 'Bearer ' + jwt.sign({ id: 'u1', nom: 'Zoé Benaïssa', role: 'acheteur', statut: 'valide', ...claims }, SECRET, { expiresIn: '1h', ...opts }),
});
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function assertMessage(r, status) {
  assert.equal(r.status, status);
  assert.match(r.headers['content-type'], /application\/json/);
  assert.equal(typeof r.json.message, 'string');
  assert.ok(r.json.message.length > 0);
}

let fakes, port;
before(async () => {
  fakes = {};
  for (const n of ['users', 'catalogue', 'dossiers', 'payments', 'notifications']) fakes[n] = await startFake();
  closers.push(...Object.values(fakes).map((f) => f.close));
  port = await startGateway(Object.fromEntries(Object.entries(fakes).map(([k, f]) => [k, f.url])));
});
after(async () => { for (const c of closers) await c(); });
const nothingReceived = () => Object.values(fakes).every((f) => f.received.length === 0);
const clear = () => Object.values(fakes).forEach((f) => (f.received.length = 0));

test('blocage /internal : 403 pour toutes les formes, même avec jeton valide', async () => {
  const paths = ['/internal/x', '/INTERNAL/x', '/%69nternal/x', '//internal/x', '/vehicles/../internal/x',
    '/vehicles/%2e%2e/internal/x', '/internal/users/..%2f..%2f..%2fusers%2fa/contact',
    '/\\internal/users/..%2f..%2f..%2fusers%2fa/contact'];
  for (const p of paths) {
    clear();
    for (const h of [{}, bearer()]) {
      const r = await raw(port, p, { headers: h });
      assertMessage(r, 403);
      assert.equal(r.json.message, FORBIDDEN, p);
    }
    assert.ok(nothingReceived(), p);
  }
});

test('401 : jeton absent, falsifié, expiré, alg none, contenu invalide', async () => {
  const none = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({ id: 'u1', nom: 'A', role: 'acheteur', statut: 'valide' })}.`;
  const cases = {
    absent: {},
    malformé: { authorization: 'Bearer abc' },
    falsifié: { authorization: 'Bearer ' + jwt.sign({ id: 'u1', nom: 'A', role: 'acheteur', statut: 'valide' }, 'autre-secret') },
    expiré: bearer({}, { expiresIn: -10 }),
    'alg none': { authorization: 'Bearer ' + none },
    'sans id': bearer({ id: undefined }),
    'sans nom': bearer({ nom: '' }),
    'rôle inconnu': bearer({ role: 'roi' }),
    'statut inconnu': bearer({ statut: 'peut-etre' }),
  };
  for (const [nom, headers] of Object.entries(cases)) {
    const r = await raw(port, '/vehicles/mine', { headers });
    assertMessage(r, 401);
    assert.ok(nothingReceived(), nom);
  }
});

test('routes publiques : méthode ET chemin exacts', async () => {
  clear();
  for (const p of ['/auth/register', '/auth/login']) {
    const r = await raw(port, p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 200);
  }
  assert.equal(fakes.users.received.length, 2);
  assertMessage(await raw(port, '/auth/login'), 401);
  assertMessage(await raw(port, '/vehicles/mine'), 401);
  assertMessage(await raw(port, '/auth/login/x', { method: 'POST' }), 401);
  assert.equal(fakes.users.received.length, 2);
  clear();
  for (const p of ['/auth/register', '/auth/login']) await raw(port, p, { method: 'POST', headers: bearer() });
  assert.equal(fakes.users.received.length, 2);
  for (const e of fakes.users.received) assert.equal(e.headers.authorization, undefined);
});

test('catalogue visible sans compte', async () => {
  for (const p of ['/vehicles', '/vehicles?marque=x', '/vehicles/12']) {
    clear();
    assert.equal((await raw(port, p)).status, 200, p);
    assert.equal(fakes.catalogue.received.length, 1, p);
    assert.equal(fakes.catalogue.received[0].url, p);
  }
  const protegees = [['GET', '/vehicles/mine'], ['GET', '/vehicles/mine/'], ['GET', '/vehicles/%6dINE'], ['GET', '/vehicles/x/../mine'],
    ['GET', '/vehicles/12/x'], ['POST', '/vehicles'], ['PUT', '/vehicles/12'], ['DELETE', '/vehicles/12'], ['GET', '/dossiers/me']];
  for (const [method, p] of protegees) {
    clear();
    assertMessage(await raw(port, p, { method }), 401);
    assert.ok(nothingReceived(), `${method} ${p}`);
  }
  const sansIdentite = (h) => Object.keys(h).filter((k) => k.startsWith('x-user-') || k === 'x-internal-key' || k === 'authorization');
  clear();
  await raw(port, '/vehicles', { headers: { 'x-user-id': 'pirate', 'x-user-role': 'admin', 'x-user-status': 'valide', 'x-user-name': 'x', 'x-internal-key': 'cle' } });
  assert.deepEqual(sansIdentite(fakes.catalogue.received[0].headers), []);
  // un jeton éventuel est ignoré, même expiré
  for (const [p, h] of [['/vehicles/12', bearer()], ['/vehicles', bearer({}, { expiresIn: -10 })]]) {
    clear();
    assert.equal((await raw(port, p, { headers: h })).status, 200, p);
    assert.deepEqual(sansIdentite(fakes.catalogue.received[0].headers), [], p);
  }
});

test('les quatre X-User-* ont les bonnes valeurs, authorization retiré', async () => {
  clear();
  const r = await raw(port, '/users/me', { headers: bearer({ role: 'vendeur', statut: 'non_valide' }) });
  assert.equal(r.status, 200);
  const h = r.json.headers;
  assert.equal(h['x-user-id'], 'u1');
  assert.equal(h['x-user-name'], encodeURIComponent('Zoé Benaïssa'));
  assert.equal(decodeURIComponent(h['x-user-name']), 'Zoé Benaïssa');
  assert.equal(h['x-user-role'], 'vendeur');
  assert.equal(h['x-user-status'], 'non_valide');
  assert.equal(h.authorization, undefined);
});

test('faux en-têtes du client : écrasés ou effacés', async () => {
  clear();
  const fake = { 'x-user-id': 'pirate', 'x-user-role': 'admin', 'x-user-status': 'valide', 'x-user-name': 'x', 'x-internal-key': 'cle' };
  await raw(port, '/users/me', { headers: { ...fake, ...bearer() } });
  const h = fakes.users.received[0].headers;
  assert.equal(h['x-user-id'], 'u1');
  assert.equal(h['x-user-role'], 'acheteur');
  assert.equal(h['x-internal-key'], undefined);
  clear();
  await raw(port, '/auth/login', { method: 'POST', headers: fake });
  const g = fakes.users.received[0].headers;
  assert.deepEqual(Object.keys(g).filter((k) => k.startsWith('x-user-') || k === 'x-internal-key'), []);
});

test('CORS : pré-vérification sans jeton acceptée, services non touchés', async () => {
  clear();
  const r = await raw(port, '/vehicles', { method: 'OPTIONS', headers: { origin: ORIGIN, 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization' } });
  assert.ok(r.status >= 200 && r.status < 300);
  assert.equal(r.headers['access-control-allow-origin'], ORIGIN);
  assert.ok(nothingReceived());
});

test('chaque préfixe arrive au bon faux service, chemin transmis intact', async () => {
  for (const [prefixe, service] of Object.entries(PREFIXES)) {
    clear();
    const url = `/${prefixe}/abc?x=1`;
    const r = await raw(port, url, { headers: bearer() });
    assert.equal(r.status, 200, prefixe);
    for (const [n, f] of Object.entries(fakes)) assert.equal(f.received.length, n === service ? 1 : 0, `${prefixe} -> ${n}`);
    assert.equal(fakes[service].received[0].url, url);
  }
  clear();
  await raw(port, '/users/me', { headers: bearer() });
  assert.equal(fakes.users.received[0].url, '/users/me');
  await raw(port, '/vehicles/mine?x=1', { headers: bearer() });
  assert.equal(fakes.catalogue.received[0].url, '/vehicles/mine?x=1');
});

test('chemin inconnu ou préfixe collé : 404', async () => {
  clear();
  for (const p of ['/usersabc', '/inconnu']) {
    const r = await raw(port, p, { headers: bearer() });
    assertMessage(r, 404);
  }
  assert.ok(nothingReceived());
});

test('chemin non décodable : 400', async () => {
  assertMessage(await raw(port, '/%zz'), 400);
  // le proxy coupe l'URL au « # » après le contrôle
  for (const [method, p] of [['GET', '/vehicles/mine#/..'], ['POST', '/users/me#/../../auth/login']]) {
    clear();
    const r = await raw(port, p, { method });
    assertMessage(r, 400);
    assert.equal(r.json.message, 'Chemin de la requête invalide.', p);
    assert.ok(nothingReceived(), p);
  }
});

test('corps JSON et multipart transmis octet pour octet', async () => {
  clear();
  const json = Buffer.from('{"nom":"Zoé","n":[1,2]}');
  await raw(port, '/vehicles', { method: 'POST', headers: { ...bearer(), 'content-type': 'application/json', 'content-length': json.length }, body: json });
  assert.equal(fakes.catalogue.received[0].body, json.toString('base64'));
  const bin = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  const multi = Buffer.concat([
    Buffer.from('--B\r\nContent-Disposition: form-data; name="f"; filename="a.bin"\r\nContent-Type: application/octet-stream\r\n\r\n'),
    bin, Buffer.from('\r\n--B--\r\n'),
  ]);
  await raw(port, '/vehicles', { method: 'POST', headers: { ...bearer(), 'content-type': 'multipart/form-data; boundary=B', 'content-length': multi.length }, body: multi });
  assert.equal(fakes.catalogue.received[1].body, multi.toString('base64'));
});

test('409 et 422 des services retransmis inchangés', async () => {
  for (const status of [409, 422]) {
    const f = await startFake({ status });
    closers.push(f.close);
    const p = await startGateway({ users: f.url, catalogue: f.url, dossiers: f.url, payments: f.url, notifications: f.url });
    const r = await raw(p, '/vehicles/1', { headers: bearer() });
    assert.equal(r.status, status);
    assert.deepEqual(r.json, { message: `Réponse ${status} du service.` });
  }
});

test('service injoignable ou muet : 503 JSON', async () => {
  const closed = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const hang = await startFake({ hang: true });
  closers.push(hang.close);
  for (const url of [`http://127.0.0.1:${closed}`, hang.url]) {
    const p = await startGateway({ users: url, catalogue: url, dossiers: url, payments: url, notifications: url }, 300);
    const r = await raw(p, '/vehicles/1', { headers: bearer() });
    assertMessage(r, 503);
  }
});

test('gestionnaire final : 500 JSON sans détail', async () => {
  const app = express();
  app.use(() => { throw new Error('secret technique'); });
  app.use(errorHandler);
  const p = await listen(app);
  const r = await raw(p, '/');
  assertMessage(r, 500);
  assert.equal(r.json.message, 'Erreur interne de la passerelle.');
});
