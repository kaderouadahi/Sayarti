const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { charger } = require('../utils/accesDossier');
const httpError = require('../utils/httpError');
const dossierFichiers = () => process.env.DOCUMENTS_DIR || '/data/documents';
const MAX = 10 * 1024 * 1024;

function typeFichier(b) {
  if (b.subarray(0,5).toString() === '%PDF-') return ['application/pdf', '.pdf'];
  if (b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return ['image/png', '.png'];
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return ['image/jpeg', '.jpg'];
  throw httpError(422, 'Seuls les fichiers PDF, PNG et JPEG sont acceptés.');
}
async function ajouter(req, res) {
  const d = await charger(req.params.id, req.user);
  if (!Buffer.isBuffer(req.body)) throw httpError(400, 'Un formulaire multipart avec le champ file est obligatoire.');
  let form;
  try {
    const r = new Request('http://localhost/upload', { method: 'POST', headers: { 'content-type': req.get('content-type') }, body: req.body });
    form = await r.formData();
  } catch { throw httpError(400, 'Formulaire de fichier invalide.'); }
  const file = form.get('file');
  if (!(file instanceof File) || !file.size || form.getAll('file').length !== 1) throw httpError(400, 'Un seul fichier non vide (champ file) est obligatoire.');
  if (file.size > MAX) throw httpError(422, 'Le fichier dépasse 10 Mo.');
  const b = Buffer.from(await file.arrayBuffer());
  const [mimeType, ext] = typeFichier(b);
  const nom = file.name.replace(/\\/g, '/').split('/').pop().replace(/[\x00-\x1f\x7f]/g, '').slice(0,180) || 'document' + ext;
  const fichier = randomUUID() + ext;
  await fs.mkdir(dossierFichiers(), { recursive: true });
  const destination = path.join(dossierFichiers(), fichier);
  await fs.writeFile(destination, b, { flag: 'wx', mode: 0o600 });
  try {
    d.documents.push({ nom, fichier, mimeType, taille: b.length, deposeParId: req.user.id, deposeParNom: req.user.nom || req.user.id });
    await d.save();
  } catch (err) {
    await fs.unlink(destination).catch(() => {});
    throw err;
  }
  return res.status(201).json(d.documents.at(-1));
}
async function liste(req,res) {
  const d = await charger(req.params.id, req.user, true);
  return res.json(d.documents);
}
async function telecharger(req,res,next) {
  const d = await charger(req.params.id, req.user, true);
  const doc = d.documents.id(req.params.docId);
  if (!doc || !/^[a-f0-9-]{36}\.(pdf|png|jpg)$/.test(doc.fichier)) throw httpError(404, 'Document introuvable.');
  const destination = path.resolve(dossierFichiers(), doc.fichier);
  try { await fs.access(destination); } catch { throw httpError(404, 'Fichier introuvable.'); }
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'private, no-store');
  return res.download(destination, doc.nom, { headers: { 'Content-Type': doc.mimeType || 'application/octet-stream' } }, err => {
    if (err) next(err);
  });
}
module.exports = { ajouter, liste, telecharger };
