'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import {
  QUALIFICATIONS,
  infoQualification,
  normaliserTelephone,
  formaterTelephone,
  telephoneValide,
} from '../../../lib/constantes';
import '../commun.css';

const MEMBRE_VIDE = {
  nom: '',
  prenom: '',
  telephone: '',
  qualification: 'PSE1',
  conducteur: false,
  formateur: false,
  mineur: false,
  bloque: false,
};

export default function Membres() {
  const [membres, setMembres] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState('');
  const [formulaire, setFormulaire] = useState(null); // null = fenêtre fermée
  const [erreur, setErreur] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);

  async function charger() {
    setChargement(true);
    const { data, error } = await supabase
      .from('planning_membres')
      .select('*')
      .order('nom')
      .order('prenom');
    if (!error) setMembres(data);
    setChargement(false);
  }

  useEffect(() => {
    charger();
  }, []);

  // ----- Fenêtre ajout / modification -----

  function ouvrirAjout() {
    setErreur('');
    setFormulaire({ ...MEMBRE_VIDE });
  }

  function ouvrirModification(membre) {
    setErreur('');
    setFormulaire({ ...membre, telephone: formaterTelephone(membre.telephone) });
  }

  function changer(champ, valeur) {
    setFormulaire((f) => ({ ...f, [champ]: valeur }));
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');

    const telephone = normaliserTelephone(formulaire.telephone);
    if (!telephoneValide(telephone)) {
      setErreur('Numéro invalide : il faut 10 chiffres (ex : 06 12 34 56 78).');
      return;
    }

    const donnees = {
      nom: formulaire.nom.trim(),
      prenom: formulaire.prenom.trim(),
      telephone,
      qualification: formulaire.qualification,
      conducteur: formulaire.conducteur,
      formateur: formulaire.formateur,
      mineur: formulaire.mineur,
      bloque: formulaire.bloque,
    };

    setEnregistrement(true);
    const { error } = formulaire.id
      ? await supabase.from('planning_membres').update(donnees).eq('id', formulaire.id)
      : await supabase.from('planning_membres').insert(donnees);
    setEnregistrement(false);

    if (error) {
      setErreur(
        error.code === '23505'
          ? 'Ce numéro de téléphone est déjà utilisé par un autre membre.'
          : 'Erreur : ' + error.message
      );
      return;
    }

    setFormulaire(null);
    charger();
  }

  // ----- Actions rapides -----

  async function basculerBlocage(membre) {
    await supabase.from('planning_membres').update({ bloque: !membre.bloque }).eq('id', membre.id);
    charger();
  }

  async function supprimer(membre) {
    const ok = window.confirm(
      `Supprimer ${membre.prenom} ${membre.nom} ?\n\n` +
        'Il sera aussi retiré de tous les événements où il est inscrit.\n' +
        'Pour lui couper seulement l\'accès, utilise plutôt "Bloquer".'
    );
    if (!ok) return;
    await supabase.from('planning_membres').delete().eq('id', membre.id);
    charger();
  }

  // ----- Filtre de recherche -----

  const texte = recherche.trim().toLowerCase();
  const texteChiffres = recherche.replace(/\D/g, '');
  const membresFiltres = membres.filter((m) => {
    if (!texte) return true;
    return (
      m.nom.toLowerCase().includes(texte) ||
      m.prenom.toLowerCase().includes(texte) ||
      (texteChiffres && m.telephone.includes(texteChiffres))
    );
  });

  const nbBloques = membres.filter((m) => m.bloque).length;

  // ----- Affichage -----

  return (
    <div>
      <div className="barre-outils">
        <h1>
          Membres ({membres.length})
          {nbBloques > 0 && (
            <span style={{ fontSize: '0.9rem', color: 'var(--rouge)', marginLeft: 10 }}>
              dont {nbBloques} bloqué{nbBloques > 1 ? 's' : ''}
            </span>
          )}
        </h1>

        <div className="barre-droite">
          <input
            className="champ-recherche"
            placeholder="🔍 Rechercher (nom, prénom, numéro)"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <button className="btn" onClick={ouvrirAjout}>
            + Ajouter un membre
          </button>
        </div>
      </div>

      <div className="tableau-conteneur">
        {chargement ? (
          <div className="vide">Chargement…</div>
        ) : membresFiltres.length === 0 ? (
          <div className="vide">
            {membres.length === 0 ? 'Aucun membre pour le moment.' : 'Aucun résultat.'}
          </div>
        ) : (
          <table className="tableau">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Prénom</th>
                <th>Téléphone</th>
                <th>Qualification</th>
                <th>Infos</th>
                <th>Accès appli</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {membresFiltres.map((m) => {
                const q = infoQualification(m.qualification);
                return (
                  <tr key={m.id} className={m.bloque ? 'ligne-bloquee' : ''}>
                    <td><strong>{m.nom}</strong></td>
                    <td>{m.prenom}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formaterTelephone(m.telephone)}</td>
                    <td>
                      <span className="badge" style={{ background: q.couleur }}>{q.nom}</span>
                    </td>
                    <td>
                      {m.conducteur && <span className="badge clair">Conducteur</span>}
                      {m.formateur && <span className="badge clair">Formateur</span>}
                      {m.mineur && <span className="badge" style={{ background: 'var(--orange)' }}>Mineur</span>}
                    </td>
                    <td>
                      {m.bloque ? (
                        <span className="badge" style={{ background: 'var(--rouge)' }}>Bloqué</span>
                      ) : (
                        <span className="badge" style={{ background: 'var(--vert)' }}>Autorisé</span>
                      )}
                    </td>
                    <td>
                      <div className="actions">
                        <button className="btn petit gris" onClick={() => ouvrirModification(m)}>
                          Modifier
                        </button>
                        <button
                          className={'btn petit ' + (m.bloque ? 'vert' : 'orange')}
                          onClick={() => basculerBlocage(m)}
                        >
                          {m.bloque ? 'Débloquer' : 'Bloquer'}
                        </button>
                        <button className="btn petit rouge" onClick={() => supprimer(m)}>
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ----- Fenêtre ajout / modification ----- */}
      {formulaire && (
        <div className="fond-fenetre" onClick={() => setFormulaire(null)}>
          <form className="fenetre" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <h2>{formulaire.id ? 'Modifier le membre' : 'Nouveau membre'}</h2>

            <div className="grille-formulaire">
              <div className="champ">
                <label>Nom</label>
                <input
                  value={formulaire.nom}
                  onChange={(e) => changer('nom', e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="champ">
                <label>Prénom</label>
                <input
                  value={formulaire.prenom}
                  onChange={(e) => changer('prenom', e.target.value)}
                  required
                />
              </div>

              <div className="champ">
                <label>Téléphone</label>
                <input
                  type="tel"
                  placeholder="06 12 34 56 78"
                  value={formulaire.telephone}
                  onChange={(e) => changer('telephone', e.target.value)}
                  required
                />
              </div>

              <div className="champ">
                <label>Qualification</label>
                <select
                  value={formulaire.qualification}
                  onChange={(e) => changer('qualification', e.target.value)}
                >
                  {QUALIFICATIONS.map((q) => (
                    <option key={q.code} value={q.code}>{q.nom}</option>
                  ))}
                </select>
              </div>

              <div className="champ pleine-largeur">
                <label>Informations</label>
                <div className="cases">
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.conducteur}
                      onChange={(e) => changer('conducteur', e.target.checked)}
                    />
                    Conducteur
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.formateur}
                      onChange={(e) => changer('formateur', e.target.checked)}
                    />
                    Formateur
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.mineur}
                      onChange={(e) => changer('mineur', e.target.checked)}
                    />
                    Mineur
                  </label>
                  <label style={{ color: 'var(--rouge)' }}>
                    <input
                      type="checkbox"
                      checked={formulaire.bloque}
                      onChange={(e) => changer('bloque', e.target.checked)}
                    />
                    Accès bloqué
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
