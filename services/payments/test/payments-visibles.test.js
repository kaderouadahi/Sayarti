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
const PAIEMENT = { _id: '507f1f77bcf86cd799439011', dossierId: 'dossier-1', acheteurId: 'acheteur-1', vendeurId: 'vendeur-1' };

const en = (id, role) => ({ 'X-User-Id': id, 'X-User-Role': role });
const ACHETEUR = en('acheteur-1', 'acheteur');

async function call(t, path, headers = ACHETEUR) {
  const server = createApp({ env: ENV }).listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { headers });
  return { status: res.status, body: await res.json() };
}

const erreur = (status, message) => ({ status, body: { message } });
const SANS_EN_TETES = erreur(401, "En-têtes d'authentification manquants.");
const PANNE = erreur(500, 'Erreur interne du service Paiement.');

// find(...).sort(...) sans base : « sort » reçoit le tri et rend la liste.
const mockFind = (t, liste = []) => {
  const sort = t.mock.fn(async () => liste);
  const find = t.mock.method(Payment, 'find', () => ({ sort }));
  return { find, sort };
};

const ROUTES = [
  { path: '/payments/me', methode: 'find' },
  { path: '/payments/dossier/dossier-1', methode: 'findOne' },
];

for (const { path, methode } of ROUTES) {
  for (const absent of ['X-User-Id', 'X-User-Role']) {
    test(`GET ${path} sans ${absent} : 401, modèle non appelé`, async (t) => {
      const model = t.mock.method(Payment, methode, () => null);
      const headers = { ...ACHETEUR };
      delete headers[absent];
      assert.deepStrictEqual(await call(t, path, headers), SANS_EN_TETES);
      assert.strictEqual(model.mock.callCount(), 0);
    });
  }

  test(`GET ${path}, panne de la base : 500 sans détail, erreur journalisée`, async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const boom = new Error('detail-secret');
    const echec = async () => { throw boom; };
    t.mock.method(Payment, methode, methode === 'find' ? () => ({ sort: echec }) : echec);
    assert.deepStrictEqual(await call(t, path), PANNE);
    assert.strictEqual(log.mock.callCount(), 1);
    assert.ok(log.mock.calls[0].arguments.includes(boom));
  });
}

test('GET /payments/me : 200, filtre acheteur ou vendeur, du plus récent au plus ancien', async (t) => {
  const liste = [{ ...PAIEMENT, createdAt: '2026-12-02' }, { ...PAIEMENT, createdAt: '2026-12-01' }];
  const { find, sort } = mockFind(t, liste);
  assert.deepStrictEqual(await call(t, '/payments/me'), { status: 200, body: liste });
  assert.strictEqual(find.mock.callCount(), 1);
  assert.deepStrictEqual(find.mock.calls[0].arguments, [{ $or: [{ acheteurId: 'acheteur-1' }, { vendeurId: 'acheteur-1' }] }]);
  assert.deepStrictEqual(sort.mock.calls[0].arguments, [{ createdAt: -1 }]);
});

for (const role of ['transitaire', 'admin']) {
  test(`GET /payments/me sans paiement (${role}) : 200, liste vide`, async (t) => {
    const { find } = mockFind(t);
    assert.deepStrictEqual(await call(t, '/payments/me', en('u-1', role)), { status: 200, body: [] });
    assert.deepStrictEqual(find.mock.calls[0].arguments, [{ $or: [{ acheteurId: 'u-1' }, { vendeurId: 'u-1' }] }]);
  });
}

const dossier = (t, headers) => call(t, '/payments/dossier/dossier-1', headers);

for (const [cas, id, role] of [['acheteur', 'acheteur-1', 'acheteur'], ['vendeur', 'vendeur-1', 'vendeur'], ['admin', 'admin-1', 'admin']]) {
  test(`GET /payments/dossier/:id par ${cas} : 200`, async (t) => {
    const findOne = t.mock.method(Payment, 'findOne', async () => PAIEMENT);
    assert.deepStrictEqual(await dossier(t, en(id, role)), { status: 200, body: PAIEMENT });
    assert.strictEqual(findOne.mock.callCount(), 1);
    assert.deepStrictEqual(findOne.mock.calls[0].arguments, [{ dossierId: 'dossier-1' }]);
  });
}

for (const [cas, id, role] of [['un autre acheteur', 'acheteur-2', 'acheteur'], ['un autre vendeur', 'vendeur-2', 'vendeur'], ['un transitaire', 'transitaire-1', 'transitaire']]) {
  test(`GET /payments/dossier/:id par ${cas} : 403`, async (t) => {
    t.mock.method(Payment, 'findOne', async () => PAIEMENT);
    assert.deepStrictEqual(await dossier(t, en(id, role)), erreur(403, "Vous n'avez pas accès à ce paiement."));
  });
}

test('GET /payments/dossier/:id sans paiement : 404', async (t) => {
  const findOne = t.mock.method(Payment, 'findOne', async () => null);
  assert.deepStrictEqual(await dossier(t), erreur(404, 'Paiement introuvable.'));
  assert.deepStrictEqual(findOne.mock.calls[0].arguments, [{ dossierId: 'dossier-1' }]);
});
