import {screen} from '@testing-library/react';
import {vi,describe,it,expect} from 'vitest';
import {ouvrirSession,session,rendre,cliquer} from './outils.jsx';

const d={_id:'7',statut:'vente_confirmee',acheteurId:'1',vendeurId:'v',historique:[{statut:'reserve',date:'2026-12-25'}],documents:[],litiges:[],contacts:[]};
const devis={_id:'q',transitaireNom:'Transit Test',statut:'en_attente',transport:1,fraisPort:1,fraisDedouanement:1,delaiSemaines:2,mode:'maritime',dateValidite:'2027-02-01'};

// La réponse de accept ne contient pas les contacts : seul GET /dossiers/{id} les renvoie.
function fauxServeur() {
  const etat={dossier:d,devis:[]};
  const json=corps=>new Response(JSON.stringify(corps),{status:200});
  etat.fetch=vi.fn(async(url,options)=>{
    if(url.endsWith('/quotes/q/accept') && options.method==='PATCH') {
      const accepte={...d,statut:'transitaire_choisi',transitaireId:'t'};
      delete accepte.contacts;
      etat.dossier={...accepte,contacts:[{id:'t',role:'transitaire',nom:'Transit Test',email:'transit@example.invalid',telephone:'0000'}]};
      etat.devis=[{...devis,statut:'accepte'}];
      return json(accepte);
    }
    if(url.endsWith('/dossiers/7/quotes')) return json(etat.devis);
    if(url.endsWith('/dossiers/7')) return json(etat.dossier);
    return new Response('{}',{status:404});
  });
  vi.stubGlobal('fetch',etat.fetch);
  return etat;
}
const actualiser=()=>cliquer(screen.getByRole('button',{name:'Actualiser'}));

describe('Page du dossier à jour',()=>{
  it('acheteur : un devis arrivé après le chargement apparaît après « Actualiser »',async()=>{
    ouvrirSession(session('acheteur'));const serveur=fauxServeur();await rendre('/dossiers/7');
    expect(screen.getByText('Aucun devis reçu pour le moment.')).toBeTruthy();
    serveur.devis=[devis];
    await actualiser();
    expect(screen.getByRole('button',{name:'Choisir ce devis'})).toBeTruthy();
  });
  it('après « Choisir ce devis », les coordonnées du transitaire s’affichent',async()=>{
    ouvrirSession(session('acheteur'));const serveur=fauxServeur();serveur.devis=[devis];await rendre('/dossiers/7');
    await cliquer(screen.getByRole('button',{name:'Choisir ce devis'}));
    expect(screen.getByText('transit@example.invalid')).toBeTruthy();
  });
  it('vendeur : « Actualiser » recharge le dossier sans appeler les devis',async()=>{
    ouvrirSession(session('vendeur'));const serveur=fauxServeur();await rendre('/dossiers/7');
    const lectures=()=>serveur.fetch.mock.calls.filter(c=>c[0].endsWith('/dossiers/7')).length;
    const avant=lectures();
    await actualiser();
    expect(lectures()).toBe(avant+1);
    expect(serveur.fetch.mock.calls.some(c=>c[0].includes('/quotes'))).toBe(false);
  });
});
