// Tests HTTP du vrai serveur Express, avec Mongoose en mémoire et services voisins simulés.
// Aucun accès à la base de développement ni aux secrets du groupe.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const mongoose = require('mongoose');
const Dossier = require('../src/models/dossier.model');
const Quote = require('../src/models/quote.model');
const app = require('../src/server');
const { transitionAutorisee }=require('../src/utils/statuts');
const id = () => String(new mongoose.Types.ObjectId());
const ids = {acheteur:id(),vendeur:id(),transitaire:id(),admin:id(),externe:id()};
const dossierId=id(), vehiculeId=id(), paiementId=id();
let db, quotes, apiUrl, server, voisins, dir, paymentDown=false, catalogueDown=false, calls=[];
const restaurations = [];
function fixture(statut='transitaire_choisi', opts={}) {
  db = new Dossier({_id:dossierId,acheteurId:ids.acheteur,acheteurNom:'Acheteur test',vendeurId:ids.vendeur,vendeurNom:'Vendeur test',transitaireId:ids.transitaire,transitaireNom:'Transitaire test',vehiculeId,paiementId,statut,historique:[{statut}],...opts});
  quotes=[]; calls=[];paymentDown=false;catalogueDown=false;
}
function same(a,b){return String(a)===String(b);}
function match(obj,filter) {
  return Object.entries(filter).every(([k,v])=>{
    if(v && typeof v==='object' && !(v instanceof Date) && !(v instanceof mongoose.Types.ObjectId)){
      if(v.$in)return v.$in.includes(obj[k]);
      if(v.$gt)return obj[k]>v.$gt;
      if(v.$lte)return obj[k]<=v.$lte;
    }
    return same(obj[k],v);
  });
}
function query(values) {return {sort(){return this;},select(){return this;},then(resolve,reject){return Promise.resolve(values).then(resolve,reject);}};}
function patch(target,key,fn){const ancien=target[key];restaurations.push(()=>target[key]=ancien);target[key]=fn;}
const listen = s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+s.address().port)));
before(async()=>{
  dir=await fs.mkdtemp(path.join(os.tmpdir(),'sayarti-p4-'));process.env.DOCUMENTS_DIR=dir;
  patch(Dossier,'findById',async key=>same(key,db._id)?new Dossier(db.toObject()):null);
  patch(Dossier,'findOneAndUpdate',async(filter,update)=>{
    if(!match(db,filter))return null;
    if(update.$set)db.set(update.$set);
    if(update.$push?.historique)db.historique.push(update.$push.historique);
    if(update.$pop?.historique)db.historique.pop();
    await db.validate();
    return new Dossier(db.toObject());
  });
  patch(Dossier,'find',filter=>query(match(db,filter)?[db]:[]));
  patch(Dossier.prototype,'save',async function(){await this.validate();db=new Dossier(this.toObject());return this;});
  patch(Quote,'exists',async filter=>quotes.find(q=>match(q,filter))||null);
  patch(Quote,'find',filter=>query(quotes.filter(q=>match(q,filter))));
  patch(Quote,'updateMany',async(filter,update)=>{for(const q of quotes.filter(q=>match(q,filter)))Object.assign(q,update);});
  voisins=http.createServer(async(req,res)=>{
    let brut='';for await(const m of req.setEncoding('utf8'))brut+=m;
    calls.push({method:req.method,path:req.url,key:req.headers['x-internal-key'],body:brut?JSON.parse(brut):undefined});
    if(req.url.startsWith('/internal/payments')&&paymentDown || req.url.startsWith('/internal/vehicles')&&catalogueDown) {res.writeHead(503,{'Content-Type':'application/json'});return res.end('{}');}
    res.setHeader('Content-Type','application/json');
    if(req.url.includes('/contact'))return res.end(JSON.stringify({id:req.url.split('/')[3],nom:'Contact test',email:'test@example.invalid',telephone:'0000'}));
    res.end('{}');
  });
  const url=await listen(voisins);
  for(const k of ['USERS_URL','PAYMENTS_URL','NOTIFICATIONS_URL','CATALOGUE_URL'])process.env[k]=url;
  process.env.INTERNAL_KEY='cle-test-non-reelle';
  server=http.createServer(app);apiUrl=await listen(server);
});
after(async()=>{
  restaurations.reverse().forEach(fn=>fn());
  // Les mocks ne persistent pas en dehors de ce processus de test.
  await Promise.all([new Promise(r=>server.close(r)),new Promise(r=>voisins.close(r))]);await fs.rm(dir,{recursive:true,force:true});
});
async function req(suffix='',method='GET',body,role='acheteur',uid=ids[role],statut='valide'){
  const headers={'X-User-Id':uid,'X-User-Role':role,'X-User-Status':statut,'X-User-Name':role};
  if(body!==undefined && !(body instanceof FormData))headers['Content-Type']='application/json';
  return fetch(apiUrl+'/dossiers'+suffix,{method,headers,body:body instanceof FormData?body:body===undefined?undefined:JSON.stringify(body)});
}
const detail='/'+dossierId;
const status=(newStatus,role='transitaire',uid=ids[role])=>req(detail+'/status','PATCH',{statut:newStatus},role,uid);
async function code(p,n){const r=await p; if(r.status!==n)assert.fail('attendu '+n+' obtenu '+r.status+' '+await r.text());return r;}
const ouvrir=(partieVisee='transitaire',role='acheteur',body={})=>req(detail+'/disputes','POST',{motif:'ne_repond_plus',partieVisee,description:'Problème de suivi',...body},role);
const resolve=(decision,justification='Décision justifiée')=>req(detail+'/disputes/resolve','PATCH',{decision,justification},'admin');

test('Module commun : ordre et exceptions P3/P4',()=>{
  assert.equal(transitionAutorisee('reserve','vente_confirmee'),true);
  assert.equal(transitionAutorisee('reserve','annule'),true);
  assert.equal(transitionAutorisee('vente_confirmee','transitaire_choisi'),true);
  assert.equal(transitionAutorisee('transitaire_choisi','remis'),false);
  assert.equal(transitionAutorisee('expedie','remis','cloture_admin'),true);
  assert.equal(transitionAutorisee('litige','annule'),false);
});
test('Suivi : permissions, transition stricte et paiement indisponible',async()=>{
  fixture();
  await code(status('expedie','acheteur'),403);
  await code(status('expedie','transitaire',ids.externe),403);
  await code(status('au_port'),409);
  await code(req(detail+'/status','PATCH',{statut:'expedie'},'transitaire',ids.transitaire,'non_valide'),403);
  await code(status('inconnu'),400);
  paymentDown=true;
  await code(status('expedie'),503);assert.equal(db.statut,'transitaire_choisi');assert.equal(db.historique.length,1);
  paymentDown=false;
  await code(status('expedie'),200);assert.equal(db.statut,'expedie');assert.ok(calls.some(c=>c.path.endsWith('/release')&&c.key==='cle-test-non-reelle'));
  await code(status('expedie'),409);
  await code(status('au_port'),200);await code(status('dedouane'),200);await code(status('remis'),200);
  assert.equal(db.historique.length,5);assert.equal(db.statut,'remis');
  await code(status('au_port'),409);
});
test('Clôture exceptionnelle admin seulement après expédition',async()=>{
  fixture('transitaire_choisi');await code(status('remis','admin'),409);
  fixture('expedie');await code(status('au_port','admin'),409);await code(status('remis','admin'),200);
});
test('Détail, coordonnées à jour et filtre admin',async()=>{
  fixture('vente_confirmee',{transitaireId:undefined});
  let r=await code(req(detail),200);assert.deepEqual((await r.json()).contacts,[]);
  await code(req(detail,'GET',undefined,'acheteur',ids.externe),403);
  await code(req('/'),403);
  await code(req('/?statut=invalide','GET',undefined,'admin'),400);
  r=await code(req('/?statut=vente_confirmee','GET',undefined,'admin'),200);assert.equal((await r.json()).length,1);
  fixture();r=await code(req(detail),200);assert.equal((await r.json()).contacts.length,2);
  r=await code(req(detail,'GET',undefined,'admin'),200);assert.equal((await r.json()).contacts.length,3);
  assert.ok(calls.some(c=>c.path.includes('/contact')));
  await code(req('/bad-id'),400);
});
test('Documents : upload, téléchargement authentifié, rejet format et accès',async()=>{
  fixture();
  const f=new FormData();f.append('file',new Blob(['%PDF-1.4\nTest\n%%EOF'],{type:'application/pdf'}),'preuve.pdf');
  let r=await code(req(detail+'/documents','POST',f),201);const doc=await r.json();assert.equal(doc.nom,'preuve.pdf');assert.equal(doc.mimeType,'application/pdf');
  assert.equal(db.documents.length,1);
  r=await code(req(detail+'/documents/'+doc._id),200);assert.match(await r.text(),/%PDF/);assert.match(r.headers.get('content-disposition'),/attachment/);
  await code(req(detail+'/documents/'+doc._id,'GET',undefined,'vendeur',ids.externe),403);
  await code(req(detail+'/documents/'+doc._id,'GET',undefined,'admin'),200);
  await code(req(detail+'/documents/'+id()),404);
  await code(req(detail+'/documents','POST',f,'admin'),403);
  await code(req(detail+'/documents','POST',{}),400);
  const bad=new FormData();bad.append('file',new Blob(['script']), 'bad.exe');
  await code(req(detail+'/documents','POST',bad),422);
  r=await code(req(detail+'/documents'),200);assert.equal((await r.json()).length,1);
});
test('Litige : ouverture, gel, réponse unique et rejet',async()=>{
  fixture('reserve');await code(ouvrir(),409);
  fixture('expedie');await code(ouvrir(),409);
  fixture();
  await code(ouvrir('acheteur'),400);
  await code(ouvrir('transitaire','acheteur',{piecesJointes:[id()]}),400);
  await code(ouvrir(),201);assert.equal(db.statut,'litige');
  await code(ouvrir(),409);await code(status('expedie'),409);
  await code(req(detail+'/cancel','PATCH',{},'acheteur'),409);
  await code(req(detail+'/quotes','POST',{},'transitaire'),409);
  await code(req(detail+'/disputes/reply','PATCH',{reponse:'Réponse'},'vendeur'),403);
  await code(req(detail+'/disputes/reply','PATCH',{reponse:'Réponse'},'transitaire'),200);
  await code(req(detail+'/disputes/reply','PATCH',{reponse:'Encore'},'transitaire'),409);
  await code(resolve('rejet',''),400);
  await code(resolve('rejet'),200);assert.equal(db.statut,'transitaire_choisi');assert.equal(db.litiges[0].decision,'rejet');
});
test('Sans devis : pas de partie visée, pas de réponse',async()=>{
  fixture('vente_confirmee',{transitaireId:undefined});
  await code(ouvrir(undefined,'acheteur',{partieVisee:undefined,motif:'aucun_devis_exploitable'}),201);
  await code(req(detail+'/disputes/reply','PATCH',{reponse:'Réponse'},'vendeur'),403);
  await code(resolve('rejet'),200);assert.equal(db.statut,'vente_confirmee');
});
test('Remplacement : devis restaurés, ancien transitaire retiré, aucun paiement',async()=>{
  fixture();
  quotes=[{dossierId,transitaireId:ids.transitaire,statut:'accepte',dateValidite:new Date(Date.now()+100000)},
    {dossierId,transitaireId:ids.externe,statut:'refuse',dateValidite:new Date(Date.now()+100000)},
    {dossierId,transitaireId:id(),statut:'refuse',dateValidite:new Date(Date.now()-100000)}];
  await code(ouvrir(),201);await code(resolve('remplacement_transitaire'),200);
  assert.equal(db.statut,'vente_confirmee');assert.equal(db.transitaireId,null);
  assert.deepEqual(quotes.map(q=>q.statut),['retire','en_attente','expire']);
  assert.equal(calls.some(c=>c.path.startsWith('/internal/payments')),false);
  await code(req(detail+'/quotes','POST',{},'transitaire'),403);
});
test('Annulation : panne paiement, panne catalogue, reprise sans double remboursement',async()=>{
  fixture();await code(ouvrir('vendeur'),201);paymentDown=true;
  await code(resolve('annulation'),503);assert.equal(db.statut,'litige');
  paymentDown=false;catalogueDown=true;
  await code(resolve('annulation'),503);assert.equal(db.statut,'litige');assert.equal(db.litiges[0].remboursementConfirme,true);
  await code(resolve('rejet'),409);
  catalogueDown=false;await code(resolve('annulation'),200);assert.equal(db.statut,'annule');
  assert.equal(calls.filter(c=>c.path.endsWith('/refund')).length,2); // échec puis succès, pas de troisième
});
test('Annulation visant le transitaire : remboursement et remise en vente',async()=>{
  fixture();await code(ouvrir(),201);await code(resolve('annulation'),200);
  assert.equal(db.statut,'annule');
  assert.ok(calls.some(c=>c.path.startsWith('/internal/payments')&&c.path.endsWith('/refund')));
  assert.ok(calls.some(c=>c.path.startsWith('/internal/vehicles/')&&c.path.endsWith('/release')));
});
test('Remplacement demandé par le transitaire contre l’acheteur',async()=>{
  fixture();
  quotes=[{dossierId,transitaireId:ids.transitaire,statut:'accepte',dateValidite:new Date(Date.now()+100000)}];
  await code(ouvrir('acheteur','transitaire'),201);await code(resolve('remplacement_transitaire'),200);
  assert.equal(db.statut,'vente_confirmee');assert.equal(db.transitaireId,null);
  assert.equal(quotes[0].statut,'retire');
  assert.equal(calls.some(c=>c.path.startsWith('/internal/payments')),false);
});
test('Remplacement sans transitaire choisi : refusé',async()=>{
  fixture('vente_confirmee',{transitaireId:undefined});
  await code(ouvrir('vendeur'),201);
  const r=await code(resolve('remplacement_transitaire'),409);
  assert.equal((await r.json()).message,'Aucun transitaire à remplacer.');
  assert.equal(db.statut,'litige');
});
test('Suivi : la notification porte le libellé accentué du statut',async()=>{
  fixture();
  for(const [statut,libelle] of [['expedie','Expédié'],['au_port','Au port'],['dedouane','Dédouané'],['remis','Remis']]){
    calls=[];
    await code(status(statut),200);assert.equal(db.statut,statut);
    const recus=calls.filter(c=>c.method==='POST'&&c.path==='/internal/notifications').map(c=>c.body);
    assert.deepEqual(recus.map(n=>n.destinataireId).sort(),[ids.acheteur,ids.vendeur].sort());
    for(const n of recus)assert.equal(n.message,'Le dossier est passé au statut : '+libelle+'.');
  }
});
