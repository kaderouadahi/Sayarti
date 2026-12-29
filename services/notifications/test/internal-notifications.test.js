const test = require('node:test');
const assert = require('node:assert');
const Notification = require('../src/models/notification.model');
const { createApp } = require('../src/app');

const ENV = {
  NOTIFICATIONS_PORT: '3999',
  MONGO_URI: 'mongodb://hote-test:27017',
  NOTIFICATIONS_DB: 'base_de_test',
  INTERNAL_KEY: 'cle-de-test',
};
const KEY = { 'X-Internal-Key': ENV.INTERNAL_KEY };
const JSON_HEADERS = { ...KEY, 'Content-Type': 'application/json' };

const DATA = {
  destinataireId: 'acheteur-1',
  dossierId: 'dossier-1',
  type: 'changement_statut',
  message: 'Votre dossier a changé de statut.',
};
const ID = '507f1f77bcf86cd799439011';

async function call(t, { headers = KEY, body } = {}) {
  const server = createApp({ env: ENV }).listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}/internal/notifications`, { method: 'POST', headers, body });
  return { status: res.status, body: await res.json() };
}

const post = (t, body) => call(t, { headers: JSON_HEADERS, body: JSON.stringify(body) });
const erreur = (status, message) => ({ status, body: { message } });
const INVALIDE = erreur(400, 'Données de la notification manquantes ou invalides.');

// Simule create sans base, mais exécute la vraie validation du schéma.
const mockCreate = (t) =>
  t.mock.method(Notification, 'create', async (data) => {
    const notification = new Notification(data);
    await notification.validate();
    return notification;
  });

test('notification pour un utilisateur : 201 avec _id et lu à false', async (t) => {
  mockCreate(t);
  const { status, body } = await post(t, DATA);
  assert.strictEqual(status, 201);
  assert.match(body._id, /^[0-9a-f]{24}$/);
  assert.strictEqual(body.lu, false);
});

test("notification pour l'admin, sans destinataireId : 201", async (t) => {
  mockCreate(t);
  const { status, body } = await post(t, { ...DATA, destinataireId: undefined, destinataireRole: 'admin' });
  assert.strictEqual(status, 201);
  assert.strictEqual(body.destinataireRole, 'admin');
});

for (const type of ['changement_statut', 'devis_recu', 'litige']) {
  test(`notification de type ${type} : 201`, async (t) => {
    mockCreate(t);
    const { status, body } = await post(t, { ...DATA, type });
    assert.strictEqual(status, 201);
    assert.strictEqual(body.type, type);
  });
}

test('lu et _id envoyés dans le corps : ignorés', async (t) => {
  const create = mockCreate(t);
  const { status, body } = await post(t, { ...DATA, lu: true, _id: ID });
  assert.strictEqual(status, 201);
  assert.strictEqual(body.lu, false);
  assert.notStrictEqual(body._id, ID);
  assert.deepStrictEqual(create.mock.calls[0].arguments, [{ ...DATA, destinataireRole: undefined }]);
});

test('sans corps : 400', async (t) => {
  mockCreate(t);
  assert.deepStrictEqual(await call(t), INVALIDE);
});

const REFUSES = [
  ['sans dossierId', { dossierId: undefined }],
  ['sans type', { type: undefined }],
  ['sans message', { message: undefined }],
  ["avec un message fait seulement d'espaces", { message: '   ' }],
  ['sans destinataireId ni destinataireRole', { destinataireId: undefined }],
  ['avec un type inconnu', { type: 'inconnu' }],
  ['avec un destinataireRole autre que « admin »', { destinataireRole: 'vendeur' }],
];

for (const [cas, champs] of REFUSES) {
  test(`${cas} : 400`, async (t) => {
    mockCreate(t);
    assert.deepStrictEqual(await post(t, { ...DATA, ...champs }), INVALIDE);
  });
}

test('sans clé interne ou avec une clé fausse : 401, create non appelé', async (t) => {
  const create = mockCreate(t);
  for (const headers of [{}, { 'X-Internal-Key': 'fausse' }]) {
    const res = await call(t, {
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(DATA),
    });
    assert.deepStrictEqual(res, erreur(401, 'Clé interne absente ou invalide.'));
  }
  assert.strictEqual(create.mock.callCount(), 0);
});

test('panne de la base : 500 sans détail, erreur journalisée', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const boom = new Error('detail-secret');
  t.mock.method(Notification, 'create', async () => { throw boom; });
  assert.deepStrictEqual(await post(t, DATA), erreur(500, 'Erreur interne du service Notifications.'));
  assert.strictEqual(log.mock.callCount(), 1);
  assert.ok(log.mock.calls[0].arguments.includes(boom));
});
