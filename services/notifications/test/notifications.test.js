const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { loadConfig } = require('../src/config');
const { createApp } = require('../src/app');
const { errorHandler } = require('../src/errors');

const ENV = {
  NOTIFICATIONS_PORT: '3999',
  MONGO_URI: 'mongodb://utilisateur:motdepasse@hote-test:27017',
  NOTIFICATIONS_DB: 'base_de_test',
  INTERNAL_KEY: 'cle-de-test',
};

async function call(t, app, path, options) {
  const server = app.listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, options);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  return { status: res.status, body: await res.json() };
}

const REFUS = { status: 401, body: { message: 'Clé interne absente ou invalide.' } };
const ILLISIBLE = { status: 400, body: { message: 'Requête illisible.' } };
const KEY = { 'X-Internal-Key': ENV.INTERNAL_KEY };

test('loadConfig lit les quatre variables', () => {
  assert.deepStrictEqual(loadConfig(ENV), {
    port: ENV.NOTIFICATIONS_PORT,
    mongoUri: ENV.MONGO_URI,
    dbName: ENV.NOTIFICATIONS_DB,
    internalKey: ENV.INTERNAL_KEY,
  });
});

for (const name of Object.keys(ENV)) {
  for (const [cas, value] of [['absente', undefined], ['vide', '']]) {
    test(`${name} ${cas} : erreur qui la nomme, sans aucune valeur`, () => {
      assert.throws(() => createApp({ env: { ...ENV, [name]: value } }), (err) => {
        assert.strictEqual(err.message, `Variable d'environnement manquante ou vide : ${name}.`);
        for (const v of Object.values(ENV)) assert.ok(!err.message.includes(v));
        return true;
      });
    });
  }
}

test('clé interne absente : 401', async (t) => {
  assert.deepStrictEqual(await call(t, createApp({ env: ENV }), '/internal/inconnue'), REFUS);
});

test('clé interne fausse (même longueur ou non) : 401', async (t) => {
  const app = createApp({ env: ENV });
  for (const key of ['cle-de-tesX', 'fausse']) {
    assert.deepStrictEqual(await call(t, app, '/internal/inconnue', { headers: { 'X-Internal-Key': key } }), REFUS);
  }
});

test('bonne clé sur une route inconnue : 404', async (t) => {
  assert.deepStrictEqual(await call(t, createApp({ env: ENV }), '/internal/inconnue', { headers: KEY }), {
    status: 404,
    body: { message: 'Route introuvable.' },
  });
});

test('JSON mal formé : 400', async (t) => {
  const options = { method: 'POST', headers: { ...KEY, 'Content-Type': 'application/json' }, body: '{oups' };
  assert.deepStrictEqual(await call(t, createApp({ env: ENV }), '/internal/inconnue', options), ILLISIBLE);
});

test('corps trop gros : 400', async (t) => {
  const options = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify('a'.repeat(200000)) };
  assert.deepStrictEqual(await call(t, createApp({ env: ENV }), '/inconnue', options), ILLISIBLE);
});

test('chemin mal encodé : 400', async (t) => {
  const app = express();
  app.get('/:id', (req, res) => res.json({}));
  app.use(errorHandler);
  assert.deepStrictEqual(await call(t, app, '/%E0%A4%A'), ILLISIBLE);
});

test('erreur imprévue : 500 sans détail, détail journalisé', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const boom = new Error('detail-secret');
  const app = express();
  app.get('/boum', () => { throw boom; });
  app.use(errorHandler);
  assert.deepStrictEqual(await call(t, app, '/boum'), {
    status: 500,
    body: { message: 'Erreur interne du service Notifications.' },
  });
  assert.strictEqual(log.mock.callCount(), 1);
  assert.ok(log.mock.calls[0].arguments.includes(boom));
});
