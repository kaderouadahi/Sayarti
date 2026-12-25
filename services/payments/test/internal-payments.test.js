const test = require('node:test');
const assert = require('node:assert');
const Payment = require('../src/models/payment.model');
const { createApp } = require('../src/app');

const ENV = {
  PAYMENTS_PORT: '3999',
  MONGO_URI: 'mongodb://hote-test:27017',
  PAYMENTS_DB: 'base_de_test',
  INTERNAL_KEY: 'cle-de-test',
};
const KEY = { 'X-Internal-Key': ENV.INTERNAL_KEY };
const JSON_HEADERS = { ...KEY, 'Content-Type': 'application/json' };

const DATA = {
  dossierId: 'dossier-1',
  acheteurId: 'acheteur-1',
  acheteurNom: 'Amine',
  vendeurId: 'vendeur-1',
  vendeurNom: 'Karim',
  montant: 15000,
};
const ID = '507f1f77bcf86cd799439011';

async function call(t, path, { method, headers = KEY, body } = {}) {
  const server = createApp({ env: ENV }).listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers, body });
  return { status: res.status, body: await res.json() };
}

const post = (t, body) => call(t, '/internal/payments', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) });
const patch = (t, action, id = ID) => call(t, `/internal/payments/${id}/${action}`, { method: 'PATCH' });
const erreur = (status, message) => ({ status, body: { message } });
const INVALIDE = erreur(400, 'Données du paiement manquantes ou invalides.');
const INTROUVABLE = erreur(404, 'Paiement introuvable.');

// Simule create sans base, mais exécute la vraie validation du schéma.
const mockCreate = (t) =>
  t.mock.method(Payment, 'create', async (data) => {
    const payment = new Payment(data);
    await payment.validate();
    return payment;
  });

test('création : 201 avec _id, statut du corps ignoré', async (t) => {
  const create = mockCreate(t);
  const { status, body } = await post(t, { ...DATA, statut: 'libere', _id: ID });
  assert.strictEqual(status, 201);
  assert.match(body._id, /^[0-9a-f]{24}$/);
  assert.notStrictEqual(body._id, ID);
  assert.strictEqual(body.statut, 'bloque');
  assert.deepStrictEqual(create.mock.calls[0].arguments, [DATA]);
});

test('création sans corps : 400', async (t) => {
  mockCreate(t);
  assert.deepStrictEqual(await call(t, '/internal/payments', { method: 'POST' }), INVALIDE);
});

for (const champ of Object.keys(DATA)) {
  test(`création sans ${champ} : 400`, async (t) => {
    mockCreate(t);
    assert.deepStrictEqual(await post(t, { ...DATA, [champ]: undefined }), INVALIDE);
  });
}

test('création avec un montant invalide : 400', async (t) => {
  mockCreate(t);
  for (const montant of [0, -5, 'abc']) {
    assert.deepStrictEqual(await post(t, { ...DATA, montant }), INVALIDE);
  }
});

test('création en double : 409', async (t) => {
  t.mock.method(Payment, 'create', async () => { throw Object.assign(new Error('E11000'), { code: 11000 }); });
  assert.deepStrictEqual(await post(t, DATA), erreur(409, 'Un paiement existe déjà pour ce dossier.'));
});

const ACTIONS = [
  { action: 'release', vise: 'libere', oppose: 'rembourse', conflit: 'Ce paiement a déjà été remboursé : il ne peut plus être libéré.' },
  { action: 'refund', vise: 'rembourse', oppose: 'libere', conflit: 'Ce paiement a déjà été libéré : il ne peut plus être remboursé.' },
];

for (const { action, vise, oppose, conflit } of ACTIONS) {
  const mockModel = (t, updated, found = null) => ({
    update: t.mock.method(Payment, 'findOneAndUpdate', async () => updated),
    find: t.mock.method(Payment, 'findById', async () => found),
  });

  test(`${action} : 200, un seul findOneAndUpdate atomique`, async (t) => {
    const { update, find } = mockModel(t, { _id: ID, statut: vise });
    assert.deepStrictEqual(await patch(t, action), { status: 200, body: { _id: ID, statut: vise } });
    assert.strictEqual(update.mock.callCount(), 1);
    assert.deepStrictEqual(update.mock.calls[0].arguments, [
      { _id: ID, statut: 'bloque' },
      { statut: vise },
      { returnDocument: 'after' },
    ]);
    assert.strictEqual(find.mock.callCount(), 0);
  });

  test(`${action} sans corps avec Content-Type JSON (comme Dossiers) : 200`, async (t) => {
    mockModel(t, { _id: ID, statut: vise });
    const res = await call(t, `/internal/payments/${ID}/${action}`, { method: 'PATCH', headers: JSON_HEADERS });
    assert.strictEqual(res.status, 200);
  });

  test(`${action} répété : 200 avec le paiement inchangé`, async (t) => {
    const { update } = mockModel(t, null, { _id: ID, statut: vise });
    assert.deepStrictEqual(await patch(t, action), { status: 200, body: { _id: ID, statut: vise } });
    assert.strictEqual(update.mock.callCount(), 1);
  });

  test(`${action} dans l'état opposé : 409`, async (t) => {
    mockModel(t, null, { _id: ID, statut: oppose });
    assert.deepStrictEqual(await patch(t, action), erreur(409, conflit));
  });

  test(`${action} d'un paiement inconnu : 404`, async (t) => {
    mockModel(t, null);
    assert.deepStrictEqual(await patch(t, action), INTROUVABLE);
  });

  test(`${action} avec un identifiant mal formé : 400, modèle non appelé`, async (t) => {
    const { update, find } = mockModel(t, null);
    for (const id of ['abc', 'douzecaracte']) {
      assert.deepStrictEqual(await patch(t, action, id), erreur(400, 'Identifiant de paiement invalide.'));
    }
    assert.strictEqual(update.mock.callCount() + find.mock.callCount(), 0);
  });
}

test('les trois routes sans clé interne : 401, modèle non appelé', async (t) => {
  const mocks = ['create', 'findOneAndUpdate', 'findById'].map((name) => t.mock.method(Payment, name, async () => null));
  const routes = [['POST', ''], ['PATCH', `/${ID}/release`], ['PATCH', `/${ID}/refund`]];
  for (const [method, path] of routes) {
    const res = await call(t, `/internal/payments${path}`, { method, headers: {} });
    assert.deepStrictEqual(res, erreur(401, 'Clé interne absente ou invalide.'));
  }
  for (const mock of mocks) assert.strictEqual(mock.mock.callCount(), 0);
});

test('erreur imprévue de la base : 500 sans détail', async (t) => {
  t.mock.method(console, 'error', () => {});
  const boom = async () => { throw new Error('detail-secret'); };
  t.mock.method(Payment, 'create', boom);
  t.mock.method(Payment, 'findOneAndUpdate', boom);
  const attendu = erreur(500, 'Erreur interne du service Paiement.');
  assert.deepStrictEqual(await post(t, DATA), attendu);
  assert.deepStrictEqual(await patch(t, 'release'), attendu);
  assert.deepStrictEqual(await patch(t, 'refund'), attendu);
});
