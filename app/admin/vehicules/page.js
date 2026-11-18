'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import '../commun.css';

const TYPES = [
  'Ambulance',
  'Véhicule léger tout-terrain',
  'Véhicule léger de commandement',
  'Véhicule de transport de lots',
  'Remorque',
  'Autre',
];

const VEHICULE_VIDE = { nom: '', type: 'Ambulance', actif: true };

export default function Vehicules() {
  const [vehicules, setVehicules] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [formulaire, setFormulaire] = useState(null);
  const [erreur, setErreur] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);

  async function charger() {
    setChargement(true);
    const { data, error } = await supabase
      .from('planning_vehicules')
      .select('*')
      .order('actif', { ascending: false })
      .order('nom');
    if (!error) setVehicules(data);
    setChargement(false);
  }

  useEffect(() => {
    charger();
  }, []);

  function ouvrirAjout() {
    setErreur('');
    setFormulaire({ ...VEHICULE_VIDE });
  }

  function ouvrirModification(v) {
    setErreur('');
    setFormulaire({ ...v, type: v.type || 'Autre' });
  }

  function changer(champ, valeur) {
    setFormulaire((f) => ({ ...f, [champ]: valeur }));
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');

    const donnees = {
      nom: formulaire.nom.trim(),
      type: formulaire.type,
      actif: formulaire.actif,
    };

    setEnregistrement(true);
    const { error } = formulaire.id
      ? await supabase.from('planning_vehicules').update(donnees).eq('id', formulaire.id)
      : await supabase.from('planning_vehicules').insert(donnees);
    setEnregistrement(false);

    if (error) {
      setErreur(
        error.code === '23505'
          ? 'Un véhicule porte déjà ce nom.'
          : 'Erreur : ' + error.message
      );
      return;
    }

    setFormulaire(null);
    charger();
  }

  async function basculerActif(v) {
    await supabase.from('planning_vehicules').update({ actif: !v.actif }).eq('id', v.id);
    charger();
  }

  async function supprimer(v) {
    const ok = window.confirm(
      `Supprimer le véhicule ${v.nom} ?\n\n` +
        'Il sera retiré de tous les événements, y compris les anciens.\n' +
        'Pour le garder dans l\'historique, utilise plutôt "Hors service".'
    );
    if (!ok) return;
    await supabase.from('planning_vehicules').delete().eq('id', v.id);
    charger();
  }

  return (
    <div>
      <div className="barre-outils">
        <h1>Véhicules ({vehicules.filter((v) => v.actif).length} actifs)</h1>
        <div className="barre-droite">
          <button className="btn" onClick={ouvrirAjout}>
            + Ajouter un véhicule
          </button>
        </div>
      </div>

      <div className="tableau-conteneur">
        {chargement ? (
          <div className="vide">Chargement…</div>
        ) : vehicules.length === 0 ? (
          <div className="vide">Aucun véhicule.</div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Type</th>
                <th>État</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {vehicules.map((v) => (
                <tr key={v.id} className={v.actif ? '' : 'ligne-bloquee'}>
                  <td><strong>{v.nom}</strong></td>
                  <td>{v.type}</td>
                  <td>
                    {v.actif ? (
                      <span className="badge" style={{ background: 'var(--vert)' }}>En service</span>
                    ) : (
                      <span className="badge" style={{ background: 'var(--rouge)' }}>Hors service</span>
                    )}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn petit gris" onClick={() => ouvrirModification(v)}>
                        Modifier
                      </button>
                      <button
                        className={'btn petit ' + (v.actif ? 'orange' : 'vert')}
                        onClick={() => basculerActif(v)}
                      >
                        {v.actif ? 'Hors service' : 'Remettre en service'}
                      </button>
                      <button className="btn petit rouge" onClick={() => supprimer(v)}>
                        Supprimer
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {formulaire && (
        <div className="fond-fenetre" onClick={() => setFormulaire(null)}>
          <form className="fenetre" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <h2>{formulaire.id ? 'Modifier le véhicule' : 'Nouveau véhicule'}</h2>

            <div className="grille-formulaire">
              <div className="champ">
                <label>Nom</label>
                <input
                  placeholder="ex : VPSP 16"
                  value={formulaire.nom}
                  onChange={(e) => changer('nom', e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="champ">
                <label>Type</label>
                <select value={formulaire.type} onChange={(e) => changer('type', e.target.value)}>
                  {TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="champ pleine-largeur">
                <div className="cases">
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.actif}
                      onChange={(e) => changer('actif', e.target.checked)}
                    />
                    En service
                  </label>
                </div>
              </div>
            </div>

            {erreur && <div className="message-erreur">{erreur}</div>}

            <div className="boutons-fenetre">
              <button type="button" className="btn gris" onClick={() => setFormulaire(null)}>
                Annuler
              </button>
              <button type="submit" className="btn" disabled={enregistrement}>
                {enregistrement ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
