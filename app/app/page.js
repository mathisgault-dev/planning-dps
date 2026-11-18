'use client';

import { useEffect, useState } from 'react';
import { MOIS } from '../../lib/planning';
import TableauPlanning from '../../components/TableauPlanning';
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

  // "Mes postes" : un tableau par mois
  function grouperParMois(liste) {
    const groupes = [];
    for (const ev of liste) {
      const [a, m] = ev.date_debut.split('-').map(Number);
      const titre = `${MOIS[m - 1]} ${a}`;
      let groupe = groupes.find((g) => g.titre === titre);
      if (!groupe) {
        groupe = { titre, liste: [] };
        groupes.push(groupe);
      }
      groupe.liste.push(ev);
    }
    return groupes;
  }

  if (etat === 'chargement') {
    return <div className="appli-connexion">Chargement…</div>;
  }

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

  return (
    <div className="appli" style={{ maxWidth: 'none' }}>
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

      <div style={{ padding: '8px' }}>
        {chargementListe && evenements.length === 0 ? (
          <div className="appli-vide">Chargement…</div>
        ) : evenements.length === 0 ? (
          <div className="appli-vide">
            {vue === 'mes'
              ? "Tu n'es inscrit sur aucun poste à venir pour le moment."
              : `Aucun événement en ${MOIS[mois].toLowerCase()} ${annee}.`}
          </div>
        ) : (
          <>
            <p style={{ textAlign: 'center', color: '#777', fontSize: '0.85rem', margin: '4px 0 10px' }}>
              ↔ Fais glisser le tableau sur le côté · ton nom est surligné en vert
            </p>

            {vue === 'tout' ? (
              <TableauPlanning titre={MOIS[mois]} evenements={evenements} mode="lecture" />
            ) : (
              grouperParMois(evenements).map((g) => (
                <TableauPlanning key={g.titre} titre={g.titre} evenements={g.liste} mode="lecture" />
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
