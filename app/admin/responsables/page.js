'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { ROLES_COMPTE, infoRoleCompte, motDePasseProvisoire } from '../../../lib/comptes';
import '../commun.css';
import './responsables.css';

const COMPTE_VIDE = { prenom: '', nom: '', email: '', motdepasse: '', roles: ['RESPONSABLE'] };

// Appelle /api/responsables avec le jeton de la personne connectée
async function appeler(methode, corps) {
  const { data } = await supabase.auth.getSession();
  const jeton = data.session?.access_token || '';
  const reponse = await fetch('/api/responsables', {
    method: methode,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const json = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new Error(json.erreur || 'Erreur inconnue');
  return json;
}

export default function Responsables() {
  const [liste, setListe] = useState([]);
  const [moi, setMoi] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [refuse, setRefuse] = useState('');
  const [formulaire, setFormulaire] = useState(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState('');

  async function charger() {
    setChargement(true);
    try {
      const json = await appeler('GET');
      setListe(json.responsables);
      setMoi(json.moi);
      setRefuse('');
    } catch (e) {
      setRefuse(e.message);
    }
    setChargement(false);
  }

  useEffect(() => {
    charger();
  }, []);

  // ----- Formulaire -----

  function ouvrirAjout() {
    setErreur('');
    setFormulaire({ ...COMPTE_VIDE, motdepasse: motDePasseProvisoire() });
  }

  function ouvrirModif(r) {
    setErreur('');
    setFormulaire({
      user_id: r.user_id,
      prenom: r.prenom || '',
      nom: r.nom || '',
      email: r.email || '',
      motdepasse: '',
      roles: r.roles || [],
    });
  }

  function changer(champ, valeur) {
    setFormulaire((f) => ({ ...f, [champ]: valeur }));
  }

  function basculerRole(code) {
    setFormulaire((f) => ({
      ...f,
      roles: f.roles.includes(code) ? f.roles.filter((r) => r !== code) : [...f.roles, code],
    }));
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    const f = formulaire;
    try {
      if (f.user_id) {
        await appeler('PATCH', {
          user_id: f.user_id,
          prenom: f.prenom,
          nom: f.nom,
          roles: f.roles,
          motdepasse: f.motdepasse || undefined,
        });
        setMessage(
          f.motdepasse
            ? `Compte de ${f.prenom} modifié. Nouveau mot de passe : ${f.motdepasse}`
            : `Compte de ${f.prenom} modifié.`
        );
      } else {
        await appeler('POST', f);
        setMessage(
          `Compte créé pour ${f.prenom} ${f.nom}. Transmets-lui son email (${f.email.trim().toLowerCase()}) ` +
            `et son mot de passe provisoire : ${f.motdepasse}`
        );
      }
      setFormulaire(null);
      charger();
    } catch (e) {
      setErreur(e.message);
    }
    setEnCours(false);
  }

  async function supprimer(r) {
    const ok = window.confirm(
      `Supprimer le compte de ${r.prenom || ''} ${r.nom || ''} (${r.email}) ?\n\n` +
        'Cette personne ne pourra plus se connecter.'
    );
    if (!ok) return;
    try {
      await appeler('DELETE', { user_id: r.user_id });
      setMessage(`Compte de ${r.prenom || r.email} supprimé.`);
      charger();
    } catch (e) {
      window.alert(e.message);
    }
  }

  // ----- Affichage -----

  if (chargement) {
    return <div className="tableau-conteneur"><div className="vide">Chargement…</div></div>;
  }

  if (refuse) {
    return <div className="tableau-conteneur"><div className="vide">{refuse}</div></div>;
  }

  return (
    <div>
      <div className="barre-outils">
        <h1>Responsables</h1>
        <div className="barre-droite">
          <button className="btn" onClick={ouvrirAjout}>
            + Nouveau responsable
          </button>
        </div>
      </div>

      {message && (
        <div className="resp-message">
          {message}
          <button type="button" onClick={() => setMessage('')} title="Fermer">✕</button>
        </div>
      )}

      <div className="tableau-conteneur">
        <table className="resp-tableau">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Rôles</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {liste.map((r) => (
              <tr key={r.user_id}>
                <td>
                  <strong>{r.nom || '—'}</strong> {r.prenom}
                  {r.user_id === moi && <span className="resp-moi">c'est toi</span>}
                </td>
                <td>{r.email}</td>
                <td>
                  {(r.roles || []).map((code) => {
                    const role = infoRoleCompte(code);
                    return (
                      <span key={code} className="resp-badge" style={{ background: role.couleur }}>
                        {role.nom}
                      </span>
                    );
                  })}
                </td>
                <td className="resp-actions">
                  <button className="btn petit gris" onClick={() => ouvrirModif(r)} title="Modifier">
                    ✏️
                  </button>
                  {r.user_id !== moi && (
                    <button className="btn petit gris" onClick={() => supprimer(r)} title="Supprimer">
                      🗑️
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ----- Fenêtre création / modification ----- */}
      {formulaire && (
        <div className="fond-fenetre" onClick={() => setFormulaire(null)}>
          <form className="fenetre" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <h2>{formulaire.user_id ? 'Modifier le compte' : 'Nouveau responsable'}</h2>

            <div className="grille-formulaire">
              <div className="champ">
                <label>Prénom</label>
                <input
                  value={formulaire.prenom}
                  onChange={(e) => changer('prenom', e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="champ">
                <label>Nom</label>
                <input value={formulaire.nom} onChange={(e) => changer('nom', e.target.value)} required />
              </div>

              <div className="champ pleine-largeur">
                <label>Email (sert d'identifiant)</label>
                <input
                  type="email"
                  value={formulaire.email}
                  onChange={(e) => changer('email', e.target.value)}
                  required
                  disabled={!!formulaire.user_id}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>
                  {formulaire.user_id
                    ? 'Nouveau mot de passe (laisser vide pour ne pas le changer)'
                    : 'Mot de passe provisoire (8 caractères minimum)'}
                </label>
                <div className="resp-mdp">
                  <input
                    value={formulaire.motdepasse}
                    onChange={(e) => changer('motdepasse', e.target.value)}
                    required={!formulaire.user_id}
                  />
                  <button
                    type="button"
                    className="btn petit gris"
                    onClick={() => changer('motdepasse', motDePasseProvisoire())}
                  >
                    🎲 Générer
                  </button>
                </div>
              </div>

              <div className="champ pleine-largeur">
                <label>Rôles</label>
                <div className="cases">
                  {ROLES_COMPTE.map((role) => (
                    <label key={role.code}>
                      <input
                        type="checkbox"
                        checked={formulaire.roles.includes(role.code)}
                        onChange={() => basculerRole(role.code)}
                      />
                      <span style={{ color: role.couleur, fontWeight: 600 }}>{role.nom}</span>
                    </label>
                  ))}
                </div>
                <small className="resp-aide">
                  Responsable planning : accès à cet espace. Formateur et Animateur simulateur : serviront
                  après la fusion des formations et du simulateur. Administrateur : gère les comptes.
                </small>
              </div>
            </div>

            {erreur && <div className="message-erreur">{erreur}</div>}

            <div className="boutons-fenetre">
              <button type="button" className="btn gris" onClick={() => setFormulaire(null)}>
                Annuler
              </button>
              <button type="submit" className="btn" disabled={enCours}>
                {enCours ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
