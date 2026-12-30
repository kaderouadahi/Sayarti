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
const ID = '507f1f77bcf86cd799439011';
const NOTIF = { _id: ID, destinataireId: 'acheteur-1', lu: true };

const en = (id, role) => ({ 'X-User-Id': id, 'X-User-Role': role });
const ACHETEUR = en('acheteur-1', 'acheteur');
const ADMIN = en('admin-1', 'admin');
const POUR_ADMIN = { $or: [{ destinataireId: 'admin-1' }, { destinataireRole: 'admin' }] };

async function call(t, path, { method, headers = ACHETEUR, body } = {}) {
  const server = createApp({ env: ENV }).listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers, body });
  return { status: res.status, body: await res.json() };
}

const lire = (t, options, id = ID) => call(t, `/notifications/${id}/read`, { method: 'PATCH', ...options });
const erreur = (status, message) => ({ status, body: { message } });
const SANS_EN_TETES = erreur(401, "En-têtes d'authentification manquants.");
const PANNE = erreur(500, 'Erreur interne du service Notifications.');

// find(...).sort(...) sans base : « sort » reçoit le tri et rend la liste.
const mockFind = (t, liste = []) => {
  const sort = t.mock.fn(async () => liste);
  const find = t.mock.method(Notification, 'find', () => ({ sort }));
  return { find, sort };
};
const mockRead = (t, updated, found = null) => ({
  update: t.mock.method(Notification, 'findOneAndUpdate', async () => updated),
  find: t.mock.method(Notification, 'findById', async () => found),
});

const ROUTES = [
  { nom: 'GET /notifications/me', appel: (t, headers) => call(t, '/notifications/me', { headers }), methode: 'find' },
  { nom: 'PATCH /notifications/:id/read', appel: (t, headers) => lire(t, { headers }), methode: 'findOneAndUpdate' },
];

for (const { nom, appel, methode } of ROUTES) {
  for (const absent of ['X-User-Id', 'X-User-Role']) {
    test(`${nom} sans ${absent} : 401, modèle non appelé`, async (t) => {
      const model = t.mock.method(Notification, methode, () => null);
      const headers = { ...ACHETEUR };
      delete headers[absent];
      assert.deepStrictEqual(await appel(t, headers), SANS_EN_TETES);
      assert.strictEqual(model.mock.callCount(), 0);
    });
  }

  test(`${nom}, panne de la base : 500 sans détail, erreur journalisée`, async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const boom = new Error('detail-secret');
    const echec = async () => { throw boom; };
    t.mock.method(Notification, methode, methode === 'find' ? () => ({ sort: echec }) : echec);
    assert.deepStrictEqual(await appel(t, ACHETEUR), PANNE);
    assert.strictEqual(log.mock.callCount(), 1);
    assert.ok(log.mock.calls[0].arguments.includes(boom));
  });
}

for (const role of ['acheteur', 'vendeur', 'transitaire']) {
  test(`GET /notifications/me (${role}) : 200, ses seules notifications, de la plus récente à la plus ancienne`, async (t) => {
    const liste = [{ ...NOTIF, createdAt: '2026-12-02' }, { ...NOTIF, createdAt: '2026-12-01' }];
    const { find, sort } = mockFind(t, liste);
    const res = await call(t, '/notifications/me', { headers: en('u-1', role) });
    assert.deepStrictEqual(res, { status: 200, body: liste });
    assert.strictEqual(find.mock.callCount(), 1);
    // Égalité stricte : aucun destinataireRole, donc jamais les notifications de l'admin.
    assert.deepStrictEqual(find.mock.calls[0].arguments, [{ destinataireId: 'u-1' }]);
    assert.deepStrictEqual(sort.mock.calls[0].arguments, [{ createdAt: -1 }]);
  });
}

test("GET /notifications/me (admin) : ajoute les notifications destinées à l'admin", async (t) => {
  const { find, sort } = mockFind(t, [NOTIF]);
  assert.deepStrictEqual(await call(t, '/notifications/me', { headers: ADMIN }), { status: 200, body: [NOTIF] });
  assert.deepStrictEqual(find.mock.calls[0].arguments, [POUR_ADMIN]);
  assert.deepStrictEqual(sort.mock.calls[0].arguments, [{ createdAt: -1 }]);
});

test('GET /notifications/me sans notification : 200, liste vide', async (t) => {
  mockFind(t);
  assert.deepStrictEqual(await call(t, '/notifications/me'), { status: 200, body: [] });
});

const MISE_A_JOUR = [{ _id: ID, destinataireId: 'acheteur-1' }, { lu: true }, { returnDocument: 'after' }];

test('PATCH read : 200, un seul findOneAndUpdate filtré sur le destinataire', async (t) => {
  const { update, find } = mockRead(t, NOTIF);
  assert.deepStrictEqual(await lire(t), { status: 200, body: NOTIF });
  assert.strictEqual(update.mock.callCount(), 1);
  assert.deepStrictEqual(update.mock.calls[0].arguments, MISE_A_JOUR);
  assert.strictEqual(find.mock.callCount(), 0);
});

test('PATCH read déjà lue : 200', async (t) => {
  // La mise à jour ne filtre pas sur « lu » : une notification déjà lue est trouvée.
  const { update } = mockRead(t, NOTIF);
  assert.deepStrictEqual(await lire(t), { status: 200, body: NOTIF });
  assert.deepStrictEqual(await lire(t), { status: 200, body: NOTIF });
  assert.deepStrictEqual(update.mock.calls[1].arguments, MISE_A_JOUR);
});

test("PATCH read par l'admin sur une notification « admin » : 200", async (t) => {
  const notif = { _id: ID, destinataireRole: 'admin', lu: true };
  const { update } = mockRead(t, notif);
  assert.deepStrictEqual(await lire(t, { headers: ADMIN }), { status: 200, body: notif });
  assert.deepStrictEqual(update.mock.calls[0].arguments, [{ _id: ID, ...POUR_ADMIN }, { lu: true }, { returnDocument: 'after' }]);
});

test('PATCH read : corps ignoré', async (t) => {
  const { update } = mockRead(t, NOTIF);
  const res = await lire(t, {
    headers: { ...ACHETEUR, 'Content-Type': 'application/json' },
    body: JSON.stringify({ lu: false, message: 'x', destinataireId: 'autre' }),
  });
  assert.deepStrictEqual(res, { status: 200, body: NOTIF });
  assert.deepStrictEqual(update.mock.calls[0].arguments, MISE_A_JOUR);
});

test('PATCH read avec un identifiant mal formé : 400, modèle non appelé', async (t) => {
  const { update, find } = mockRead(t, null);
  for (const id of ['abc', 'douzecaracte']) {
    assert.deepStrictEqual(await lire(t, {}, id), erreur(400, 'Identifiant de notification invalide.'));
  }
  assert.strictEqual(update.mock.callCount() + find.mock.callCount(), 0);
});

test("PATCH read d'un autre destinataire : 403, aucune écriture", async (t) => {
  const { update } = mockRead(t, null, { _id: ID, destinataireId: 'vendeur-1', lu: false });
  const ecritures = [
    ...['create', 'insertMany', 'bulkWrite', 'updateOne', 'updateMany', 'replaceOne', 'findByIdAndUpdate',
      'findOneAndReplace', 'findByIdAndDelete', 'findOneAndDelete', 'deleteOne', 'deleteMany']
      .map((nom) => t.mock.method(Notification, nom, async () => null)),
    ...['save', 'updateOne', 'deleteOne'].map((nom) => t.mock.method(Notification.prototype, nom, async () => null)),
  ];
  assert.deepStrictEqual(await lire(t), erreur(403, 'Cette notification ne vous est pas destinée.'));
  assert.strictEqual(update.mock.callCount(), 1);
  assert.deepStrictEqual(update.mock.calls[0].arguments, MISE_A_JOUR);
  for (const ecriture of ecritures) assert.strictEqual(ecriture.mock.callCount(), 0);
});

test("PATCH read d'une notification inexistante : 404", async (t) => {
  const { find } = mockRead(t, null);
  assert.deepStrictEqual(await lire(t), erreur(404, 'Notification introuvable.'));
  assert.deepStrictEqual(find.mock.calls[0].arguments, [ID]);
});
