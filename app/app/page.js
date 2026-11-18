'use client';

import { useEffect, useState } from 'react';
import { MOIS, infoType, infoStatut, periodeTexte, horairesTexte } from '../../lib/planning';
import { infoRole, infoPresence, nomCourt, grouperParEquipe } from '../../lib/affectations';
import './appli.css';

export default function AppliSecouristes() {
  const maintenant = new Date();
  // chargement | connexion | ok
  const [etat, setEtat] = useState('chargement');
  const [vue, setVue] = useState('mes'); // mes | tout
  const [annee, setAnnee] = useState(maintenant.getFullYear());
  const [mois, setMois] = useState(maintenant.getMonth());
  const [evenements, setEvenements] = useState([]);
  const [prenom, setPrenom] = useState('');
  const [chargementListe, setChargementListe] = useState(false);

  // formulaire de connexion
  const [code, setCode] = useState('');
  const [telephone, setTelephone] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  async function charger() {
    setChargementListe(true);
    const url = vue === 'mes' ? '/api/planning?mes=1' : `/api/planning?annee=${annee}&mois=${mois}`;
    try {
      const reponse = await fetch(url, { cache: 'no-store' });
      if (reponse.status === 401) {
        setEtat('connexion');
        return;
      }
      const donnees = await reponse.json();
      setPrenom(donnees.moi.prenom);
      setEvenements(donnees.evenements);
      setEtat('ok');
    } catch {
      setErreur('Pas de connexion internet ?');
    } finally {
      setChargementListe(false);
    }
  }

  useEffect(() => {
    charger();
  }, [vue, annee, mois]);

  async function connexion(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    try {
      const reponse = await fetch('/api/connexion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, telephone }),
      });
      const donnees = await reponse.json();
      if (!reponse.ok) {
        setErreur(donnees.erreur || 'Connexion impossible.');
      } else {
        setCode('');
        setTelephone('');
        await charger();
      }
    } catch {
      setErreur('Pas de connexion internet ?');
    }
    setEnCours(false);
  }

  async function deconnexion() {
    await fetch('/api/deconnexion', { method: 'POST' });
    setEvenements([]);
    setEtat('connexion');
  }

  function moisPrecedent() {
    if (mois === 0) {
      setMois(11);
      setAnnee(annee - 1);
    } else {
      setMois(mois - 1);
    }
  }

  function moisSuivant() {
    if (mois === 11) {
      setMois(0);
      setAnnee(annee + 1);
    } else {
      setMois(mois + 1);
    }
  }

  // ----- Écran de chargement -----
  if (etat === 'chargement') {
    return <div className="appli-connexion">Chargement…</div>;
  }

  // ----- Écran de connexion -----
  if (etat === 'connexion') {
    return (
      <div className="appli-connexion">
        <form className="appli-carte-connexion" onSubmit={connexion}>
          <h1>Planning FFSS 41</h1>
          <p style={{ marginTop: 0, color: '#555' }}>Espace secouristes</p>

          <label htmlFor="code">Code de l'association</label>
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            required
          />

          <label htmlFor="tel">Ton numéro de téléphone</label>
          <input
            id="tel"
            type="tel"
            inputMode="tel"
            placeholder="06 12 34 56 78"
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            autoComplete="tel"
            required
          />

          <button className="bouton" type="submit" disabled={enCours}>
            {enCours ? 'Vérification…' : 'Entrer'}
          </button>

          {erreur && <div className="appli-erreur">{erreur}</div>}
        </form>
      </div>
    );
  }

  // ----- Planning -----
  return (
    <div className="appli">
      <header className="appli-entete">
        <div>
          <strong>Planning FFSS 41</strong>
          <small>Bonjour {prenom} 👋</small>
        </div>
        <button className="appli-deco" onClick={deconnexion}>Quitter</button>
      </header>

      <div className="appli-onglets">
        <button className={vue === 'mes' ? 'actif' : ''} onClick={() => setVue('mes')}>
          Mes postes
        </button>
        <button className={vue === 'tout' ? 'actif' : ''} onClick={() => setVue('tout')}>
          Planning
        </button>
      </div>

      {vue === 'tout' && (
        <div className="appli-mois">
          <button onClick={moisPrecedent}>◀</button>
          <strong>{MOIS[mois]} {annee}</strong>
          <button onClick={moisSuivant}>▶</button>
        </div>
      )}

      <div className="appli-liste">
        {chargementListe && evenements.length === 0 ? (
          <div className="appli-vide">Chargement…</div>
        ) : evenements.length === 0 ? (
          <div className="appli-vide">
            {vue === 'mes'
              ? "Tu n'es inscrit sur aucun poste à venir pour le moment."
              : `Aucun événement en ${MOIS[mois].toLowerCase()} ${annee}.`}
          </div>
        ) : (
          evenements.map((ev) => <CarteEvenement key={ev.id} ev={ev} />)
        )}
      </div>
    </div>
  );
}

function CarteEvenement({ ev }) {
  const type = infoType(ev.type);
  const statut = infoStatut(ev.statut);
  const horaires = horairesTexte(ev);
  const moi = ev.affectations.find((a) => a.moi);
  const groupes = grouperParEquipe(ev.affectations, (a) => a);
  const avecFonction = ev.affectations.filter((a) => a.fonction);

  let classe = 'appli-ev';
  if (ev.statut === 'ANNULE') classe += ' annule';
  if (moi) classe += ' inscrit';

  return (
    <div className={classe} style={{ borderLeftColor: type.couleur }}>
      <div className="appli-haut">
        <span className="appli-date">{periodeTexte(ev)}</span>
        <span className="appli-statut" style={{ background: statut.couleur }}>{statut.nom}</span>
      </div>

      <div className="appli-titre">
        <span className="badge" style={{ background: type.couleur }}>{type.nom}</span> {ev.titre}
      </div>

      {moi && (
        <div className="appli-moi">
          ✅ Tu es inscrit
          {moi.equipe ? ` · Équipe ${moi.equipe}` : ''}
          {' · '}{infoRole(moi.role).nom}
          {moi.fonction ? ` · ${moi.fonction}` : ''}
          {moi.statut_presence !== 'INSCRIT' ? ` · ${infoPresence(moi.statut_presence).nom}` : ''}
        </div>
      )}

      <div className="appli-details">
        {(ev.lieu || ev.lieu_precis) && (
          <div>📍 {[ev.lieu, ev.lieu_precis].filter(Boolean).join(' — ')}</div>
        )}
        {horaires && <div>🕒 {horaires}</div>}
        {ev.vehicules.length > 0 && <div>🚑 {ev.vehicules.join(' · ')}</div>}
        {ev.tenue && <div>👕 Tenue : {ev.tenue}</div>}
        {ev.participants_externes && <div>👥 {ev.participants_externes}</div>}
        {ev.infos && <div className="appli-infos">{ev.infos}</div>}
      </div>

      {ev.affectations.length > 0 && (
        <details className="appli-equipes" open={!!moi}>
          <summary>Voir les équipes ({ev.affectations.length})</summary>

          {groupes.map(([numero, liste]) => (
            <div key={numero} className="appli-equipe">
              <div className="appli-equipe-nom">{numero === 0 ? 'Hors équipe' : `Équipe ${numero}`}</div>
              <div className="appli-personnes">
                {liste.map((a, i) => {
                  const role = infoRole(a.role);
                  return (
                    <span
                      key={i}
                      className={'appli-personne ' + a.statut_presence + (a.moi ? ' moi' : '')}
                    >
                      {nomCourt(a)} {role.court && <small>({role.court})</small>}
                      {infoPresence(a.statut_presence).symbole}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}

          {avecFonction.length > 0 && (
            <div className="appli-fonctions">
              {avecFonction.map((a, i) => (
                <div key={i}>
                  <strong>{a.fonction} :</strong> {nomCourt(a)}
                </div>
              ))}
            </div>
          )}
        </details>
      )}
    </div>
  );
}
