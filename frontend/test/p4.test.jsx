import {screen,fireEvent,within,waitFor} from '@testing-library/react';
import {vi,describe,it,expect} from 'vitest';
import {ouvrirSession,session,rendre,fauxFetch,cliquer} from './outils.jsx';
import {api} from '../src/api.js';
const d={_id:'7',statut:'transitaire_choisi',acheteurId:'a',vendeurId:'v',transitaireId:'1',vehicule:{marque:'Peugeot',modele:'208'},historique:[{statut:'reserve',date:'2026-12-25'}],documents:[],litiges:[],contacts:[{id:'a',role:'acheteur',nom:'Test acheteur',email:'test@example.invalid',telephone:'0000'}]};
describe('P4 – écrans du dossier',()=>{
  it('le transitaire sélectionné voit exactement sept étapes et la prochaine action',async()=>{
    ouvrirSession(session('transitaire'));fauxFetch(200,d);await rendre('/dossiers/7');
    expect(screen.getAllByRole('listitem').filter(x=>x.closest('.p4-timeline')).length).toBe(7);
    expect(screen.getByRole('button',{name:'Passer à : Expédié'})).toBeTruthy();
    expect(screen.getByText('test@example.invalid')).toBeTruthy();
  });
  it('un acheteur ne peut pas changer le statut et peut ouvrir un litige',async()=>{
    ouvrirSession(session('acheteur'));fauxFetch(200,{...d,acheteurId:'1',transitaireId:'t'});await rendre('/dossiers/7');
    expect(screen.queryByRole('button',{name:/Passer à/})).toBeNull();
    expect(screen.getByRole('button',{name:'Ouvrir et geler le dossier'})).toBeTruthy();
  });
  it('503 : l’étape reste la même et un message apparaît',async()=>{
    ouvrirSession(session('transitaire'));
    const spy=vi.fn(async(_url,options)=> options.method==='PATCH'?new Response(JSON.stringify({message:'Paiement indisponible.'}),{status:503}):new Response(JSON.stringify(d),{status:200}));
    vi.stubGlobal('fetch',spy);await rendre('/dossiers/7');
    await cliquer(screen.getByRole('button',{name:'Passer à : Expédié'}));
    expect(screen.getByRole('alert').textContent).toContain('Paiement indisponible.');
    expect(screen.getByRole('button',{name:'Passer à : Expédié'})).toBeTruthy();
    expect(JSON.parse(spy.mock.calls.find(c=>c[1].method==='PATCH')[1].body)).toEqual({statut:'expedie'});
  });
  it('litige ouvert : gel et réponse seulement à la partie ciblée',async()=>{
    ouvrirSession(session('transitaire'));fauxFetch(200,{...d,statut:'litige',statutAvantLitige:'transitaire_choisi',litiges:[{_id:'l',motif:'ne_repond_plus',description:'Test',auteurRole:'acheteur',partieVisee:'transitaire'}]});await rendre('/dossiers/7');
    expect(screen.queryByRole('button',{name:/Passer à/})).toBeNull();
    expect(screen.getByRole('button',{name:'Envoyer la réponse'})).toBeTruthy();
  });
  it('admin : résolution du litige et pas de bouton de dépôt',async()=>{
    ouvrirSession(session('admin'));fauxFetch(200,{...d,statut:'litige',statutAvantLitige:'transitaire_choisi',litiges:[{_id:'l',motif:'ne_repond_plus',description:'Test',auteurRole:'acheteur',partieVisee:'transitaire'}]});await rendre('/dossiers/7');
    expect(screen.getByRole('button',{name:'Appliquer la décision'})).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Déposer le document'})).toBeNull();
  });
  const decisions=async(litige={},dossier={})=>{
    ouvrirSession(session('admin'));fauxFetch(200,{...d,statut:'litige',statutAvantLitige:'transitaire_choisi',...dossier,litiges:[{_id:'l',motif:'ne_repond_plus',description:'Test',auteurRole:'acheteur',partieVisee:'transitaire',...litige}]});await rendre('/dossiers/7');
    return [...screen.getByRole('button',{name:'Appliquer la décision'}).form.elements.decision.options].map(o=>o.value).filter(Boolean);
  };
  it.each(['acheteur','vendeur','transitaire'])('admin, transitaire choisi, partie visée %s : les trois décisions',async partieVisee=>{
    expect(await decisions({partieVisee})).toEqual(['annulation','remplacement_transitaire','rejet']);
  });
  it('admin, aucun transitaire : annulation et rejet',async()=>{
    expect(await decisions({partieVisee:'vendeur'},{statutAvantLitige:'vente_confirmee',transitaireId:undefined})).toEqual(['annulation','rejet']);
  });
  it('admin, remboursement confirmé : annulation seulement',async()=>{
    expect(await decisions({remboursementConfirme:true})).toEqual(['annulation']);
  });
  it('admin : filtrage par statut envoyé à la passerelle',async()=>{
    ouvrirSession(session('admin'));const spy=fauxFetch(200,[d]);await rendre('/admin/dossiers');
    fireEvent.change(screen.getByLabelText('Filtrer par statut'),{target:{value:'litige'}});
    await waitFor(()=>expect(spy.mock.calls.some(c=>c[0].endsWith('/dossiers?statut=litige'))).toBe(true));
  });
  it('téléchargement : blob avec authentification plutôt que JSON',async()=>{
    const s=session();ouvrirSession(s);
    const spy=vi.fn(async()=>new Response('%PDF-1.4',{status:200,headers:{'Content-Type':'application/pdf'}}));vi.stubGlobal('fetch',spy);
    const blob=await api('/dossiers/7/documents/8',{format:'blob'});
    expect(blob.size).toBe(8);
    expect(spy.mock.calls[0][1].headers.Authorization).toBe('Bearer '+s.token);
  });
});
