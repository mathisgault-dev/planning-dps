'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import {
  TYPES_EVENEMENT,
  STATUTS,
  MOIS,
  infoType,
  infoStatut,
  dateIso,
  dernierJourDuMois,
  jourSemaine,
  dateCourte,
  horairesTexte,
} from '../../../lib/planning';
import {
  infoRole,
  infoPresence,
  nomCourt,
  grouperParEquipe,
  verifierEquipe,
} from '../../../lib/affectations';
import Inscriptions from './Inscriptions';
import '../commun.css';
import './planning.css';
import './inscriptions.css';

const EVENEMENT_VIDE = {
  type: 'DPS',
  titre: '',
  lieu: '',
  lieu_precis: '',
  date_debut: '',
  date_fin: '',
  heure_debut: '',
  heure_fin: '',
  tenue: '',
  participants_externes: '',
  infos: '',
  statut: 'EN_ATTENTE',
  convocation_envoyee: false,
  message_rdv: false,
  vehicules: [],
};

// ----- Résumé des équipes affiché sur la carte -----
function ResumeEquipes({ affectations }) {
  if (!affectations || affectations.length === 0) return null;

  const getMembre = (a) => a.planning_membres;
  const groupes = grouperParEquipe(affectations, getMembre);
  const avecFonction = affectations.filter((a) => a.fonction);

  return (
    <div className="ce-equipes">
      {groupes.map(([numero, liste]) => {
        const verif =
          numero === 0
            ? null
            : verifierEquipe(liste.map((a) => ({ ...a, mineur: a.planning_membres?.mineur })));
        return (
          <div key={numero} className="ligne-equipe">
            <span className="nom-equipe">{numero === 0 ? 'Hors équipe' : `Équipe ${numero}`}</span>
            {liste.map((a) => {
              const role = infoRole(a.role);
              const presence = infoPresence(a.statut_presence);
              return (
                <span
                  key={a.id}
                  className={
                    'personne presence-' + a.statut_presence +
                    (a.planning_membres?.mineur ? ' mineur' : '')
                  }
                >
                  {nomCourt(a.planning_membres)} {role.court && <small>({role.court})</small>}
                  {presence.symbole}
                </span>
              );
            })}
            {verif && (
              <span className={'verif ' + (verif.ok ? 'ok' : 'ko')} title={verif.problemes.join(', ')}>
                {verif.ok ? '✅' : '⚠️ ' + verif.problemes.join(', ')}
              </span>
            )}
          </div>
        );
      })}

      {avecFonction.length > 0 && (
        <div className="fonctions">
          {avecFonction.map((a) => (
            <span key={a.id}>
              <strong>{a.fonction} :</strong> {nomCourt(a.planning_membres)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Planning() {
  const maintenant = new Date();
  const [annee, setAnnee] = useState(maintenant.getFullYear());
  const [mois, setMois] = useState(maintenant.getMonth());
  const [evenements, setEvenements] = useState([]);
  const [vehicules, setVehicules] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [formulaire, setFormulaire] = useState(null);
  const [inscriptionsDe, setInscriptionsDe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);

  // ----- Chargement -----

  async function charger() {
    setChargement(true);
    const debutMois = dateIso(annee, mois, 1);
    const finMois = dateIso(annee, mois, dernierJourDuMois(annee, mois));
    // on cherche aussi depuis le mois précédent pour attraper les événements sur plusieurs jours
    const debutRecherche = dateIso(mois === 0 ? annee - 1 : annee, (mois + 11) % 12, 1);

    const { data, error } = await supabase
      .from('planning_evenements')
      .select(
        '*, ' +
          'planning_evenement_vehicules(vehicule_id, planning_vehicules(nom)), ' +
          'planning_affectations(id, membre_id, role, fonction, equipe, statut_presence, ' +
          'planning_membres(nom, prenom, qualification, mineur))'
      )
      .gte('date_debut', debutRecherche)
      .lte('date_debut', finMois)
      .order('date_debut')
      .order('heure_debut', { nullsFirst: true });

    if (!error) {
      setEvenements(data.filter((ev) => (ev.date_fin || ev.date_debut) >= debutMois));
    }
    setChargement(false);
  }

  useEffect(() => {
    charger();
  }, [annee, mois]);

  useEffect(() => {
    supabase
      .from('planning_vehicules')
      .select('id, nom, actif')
      .order('nom')
      .then(({ data }) => setVehicules(data || []));
  }, []);

  // ----- Formulaire -----

  function ouvrirAjout() {
    setErreur('');
    const memeMois = annee === maintenant.getFullYear() && mois === maintenant.getMonth();
    const jour = memeMois ? maintenant.getDate() : 1;
    setFormulaire({ ...EVENEMENT_VIDE, date_debut: dateIso(annee, mois, jour) });
  }

  function ouvrirDepuis(ev, copie) {
    setErreur('');
    setFormulaire({
      id: copie ? undefined : ev.id,
      type: ev.type,
      titre: ev.titre,
      lieu: ev.lieu || '',
      lieu_precis: ev.lieu_precis || '',
      date_debut: ev.date_debut,
      date_fin: ev.date_fin || '',
      heure_debut: ev.heure_debut ? ev.heure_debut.slice(0, 5) : '',
      heure_fin: ev.heure_fin ? ev.heure_fin.slice(0, 5) : '',
      tenue: ev.tenue || '',
      participants_externes: ev.participants_externes || '',
      infos: ev.infos || '',
      statut: copie ? 'EN_ATTENTE' : ev.statut,
      convocation_envoyee: copie ? false : ev.convocation_envoyee,
      message_rdv: copie ? false : ev.message_rdv,
      vehicules: ev.planning_evenement_vehicules.map((x) => x.vehicule_id),
    });
  }

  function changer(champ, valeur) {
    setFormulaire((f) => ({ ...f, [champ]: valeur }));
  }

  function basculerVehicule(id) {
    setFormulaire((f) => ({
      ...f,
      vehicules: f.vehicules.includes(id)
        ? f.vehicules.filter((v) => v !== id)
        : [...f.vehicules, id],
    }));
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const f = formulaire;

    if (f.date_fin && f.date_fin < f.date_debut) {
      setErreur('La date de fin est avant la date de début.');
      return;
    }

    const donnees = {
      type: f.type,
      titre: f.titre.trim(),
      lieu: f.lieu.trim() || null,
      lieu_precis: f.lieu_precis.trim() || null,
      date_debut: f.date_debut,
      date_fin: f.date_fin && f.date_fin !== f.date_debut ? f.date_fin : null,
      heure_debut: f.heure_debut || null,
      heure_fin: f.heure_fin || null,
      tenue: f.tenue.trim() || null,
      participants_externes: f.participants_externes.trim() || null,
      infos: f.infos.trim() || null,
      statut: f.statut,
      convocation_envoyee: f.convocation_envoyee,
      message_rdv: f.message_rdv,
    };

    setEnregistrement(true);

    let id = f.id;
    if (id) {
      const { error } = await supabase.from('planning_evenements').update(donnees).eq('id', id);
      if (error) {
        setEnregistrement(false);
        setErreur('Erreur : ' + error.message);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from('planning_evenements')
        .insert(donnees)
        .select('id')
        .single();
      if (error) {
        setEnregistrement(false);
        setErreur('Erreur : ' + error.message);
        return;
      }
      id = data.id;
    }

    // Véhicules : on efface puis on remet la sélection
    await supabase.from('planning_evenement_vehicules').delete().eq('evenement_id', id);
    if (f.vehicules.length > 0) {
      await supabase
        .from('planning_evenement_vehicules')
        .insert(f.vehicules.map((vehicule_id) => ({ evenement_id: id, vehicule_id })));
    }

    setEnregistrement(false);
    setFormulaire(null);

    // On affiche le mois de l'événement enregistré
    const [a, m] = f.date_debut.split('-').map(Number);
    if (a === annee && m - 1 === mois) {
      charger();
    } else {
      setAnnee(a);
      setMois(m - 1);
    }
  }

  // ----- Actions rapides -----

  async function basculerCase(ev, champ) {
    const valeur = !ev[champ];
    setEvenements((liste) => liste.map((x) => (x.id === ev.id ? { ...x, [champ]: valeur } : x)));
    await supabase.from('planning_evenements').update({ [champ]: valeur }).eq('id', ev.id);
  }

  async function supprimer(ev) {
    const ok = window.confirm(
      `Supprimer « ${ev.titre} » du ${dateCourte(ev.date_debut)} ?\n\n` +
        'Les inscriptions des secouristes seront aussi supprimées.\n' +
        'Pour garder une trace, mets plutôt le statut "Annulé".'
    );
    if (!ok) return;
    await supabase.from('planning_evenements').delete().eq('id', ev.id);
    charger();
  }

  // ----- Affichage -----

  const vehiculesProposes = formulaire
    ? vehicules.filter((v) => v.actif || formulaire.vehicules.includes(v.id))
    : [];

  return (
    <div>
      <div className="barre-outils">
        <h1>Planning {MOIS[mois]} {annee}</h1>
        <div className="barre-droite">
          <button className="btn" onClick={ouvrirAjout}>
            + Nouvel événement
          </button>
        </div>
      </div>

      <div className="navigation-annee">
        <button className="btn petit gris" onClick={() => setAnnee(annee - 1)}>◀ {annee - 1}</button>
        <strong>{annee}</strong>
        <button className="btn petit gris" onClick={() => setAnnee(annee + 1)}>{annee + 1} ▶</button>
      </div>

      <div className="onglets-mois">
        {MOIS.map((nom, i) => (
          <button key={nom} className={i === mois ? 'actif' : ''} onClick={() => setMois(i)}>
            {nom}
          </button>
        ))}
      </div>

      {chargement ? (
        <div className="tableau-conteneur"><div className="vide">Chargement…</div></div>
      ) : evenements.length === 0 ? (
        <div className="tableau-conteneur">
          <div className="vide">Aucun événement en {MOIS[mois].toLowerCase()} {annee}.</div>
        </div>
      ) : (
        <div className="liste-evenements">
          {evenements.map((ev) => {
            const type = infoType(ev.type);
            const statut = infoStatut(ev.statut);
            const nomsVehicules = ev.planning_evenement_vehicules
              .map((x) => x.planning_vehicules?.nom)
              .filter(Boolean)
              .sort();
            const horaires = horairesTexte(ev);
            const nbInscrits = ev.planning_affectations.length;

            return (
              <div
                key={ev.id}
                className={'carte-evenement' + (ev.statut === 'ANNULE' ? ' annule' : '')}
                style={{ borderLeftColor: type.couleur }}
              >
                <div className="ce-date">
                  <div className="ce-jour">{jourSemaine(ev.date_debut)}</div>
                  <div className="ce-numero">{dateCourte(ev.date_debut)}</div>
                  {ev.date_fin && (
                    <div className="ce-fin">
                      au {jourSemaine(ev.date_fin)} {dateCourte(ev.date_fin)}
                    </div>
                  )}
                </div>

                <div>
                  <div className="ce-titre-ligne">
                    <span className="badge" style={{ background: type.couleur }}>{type.nom}</span>
                    <strong className="ce-titre">{ev.titre}</strong>
                  </div>

                  <div className="ce-details">
                    {(ev.lieu || ev.lieu_precis) && (
                      <div>📍 {[ev.lieu, ev.lieu_precis].filter(Boolean).join(' — ')}</div>
                    )}
                    {horaires && <div>🕒 {horaires}</div>}
                    {nomsVehicules.length > 0 && <div>🚑 {nomsVehicules.join(' · ')}</div>}
                    {ev.tenue && <div>👕 Tenue : {ev.tenue}</div>}
                    {ev.participants_externes && <div>👥 {ev.participants_externes}</div>}
                    {ev.infos && <div className="ce-infos">{ev.infos}</div>}
                  </div>

                  <ResumeEquipes affectations={ev.planning_affectations} />
                </div>

                <div className="ce-droite">
                  <span className="statut" style={{ background: statut.couleur }}>{statut.nom}</span>

                  <button className="btn" onClick={() => setInscriptionsDe(ev)}>
                    👥 Inscriptions ({nbInscrits})
                  </button>

                  <label className="ce-case">
                    <input
                      type="checkbox"
                      checked={ev.convocation_envoyee}
                      onChange={() => basculerCase(ev, 'convocation_envoyee')}
                    />
                    Convocation envoyée
                  </label>
                  <label className="ce-case">
                    <input
                      type="checkbox"
                      checked={ev.message_rdv}
                      onChange={() => basculerCase(ev, 'message_rdv')}
                    />
                    Message RDV
                  </label>

                  <div className="actions">
                    <button className="btn petit gris" onClick={() => ouvrirDepuis(ev, false)}>Modifier</button>
                    <button className="btn petit gris" onClick={() => ouvrirDepuis(ev, true)}>Dupliquer</button>
                    <button className="btn petit rouge" onClick={() => supprimer(ev)}>Supprimer</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ----- Fenêtre des inscriptions ----- */}
      {inscriptionsDe && (
        <Inscriptions
          evenement={inscriptionsDe}
          onFermer={() => {
            setInscriptionsDe(null);
            charger();
          }}
        />
      )}

      {/* ----- Fenêtre création / modification ----- */}
      {formulaire && (
        <div className="fond-fenetre" onClick={() => setFormulaire(null)}>
          <form className="fenetre large" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <h2>
              {formulaire.id ? 'Modifier l\'événement' : 'Nouvel événement'}
            </h2>

            <div className="grille-formulaire">
              <div className="champ">
                <label>Type</label>
                <select value={formulaire.type} onChange={(e) => changer('type', e.target.value)}>
                  {TYPES_EVENEMENT.map((t) => (
                    <option key={t.code} value={t.code}>{t.nom}</option>
                  ))}
                </select>
              </div>

              <div className="champ">
                <label>Statut</label>
                <select value={formulaire.statut} onChange={(e) => changer('statut', e.target.value)}>
                  {STATUTS.map((s) => (
                    <option key={s.code} value={s.code}>{s.nom}</option>
                  ))}
                </select>
              </div>

              <div className="champ pleine-largeur">
                <label>Titre</label>
                <input
                  placeholder="ex : Marathon Perche V."
                  value={formulaire.titre}
                  onChange={(e) => changer('titre', e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="champ">
                <label>Lieu (commune)</label>
                <input
                  placeholder="ex : NAVEIL 41"
                  value={formulaire.lieu}
                  onChange={(e) => changer('lieu', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Lieu précis</label>
                <input
                  placeholder="ex : Salle des fêtes de Naveil"
                  value={formulaire.lieu_precis}
                  onChange={(e) => changer('lieu_precis', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Date de début</label>
                <input
                  type="date"
                  value={formulaire.date_debut}
                  onChange={(e) => changer('date_debut', e.target.value)}
                  required
                />
              </div>

              <div className="champ">
                <label>Date de fin (si plusieurs jours)</label>
                <input
                  type="date"
                  value={formulaire.date_fin}
                  min={formulaire.date_debut}
                  onChange={(e) => changer('date_fin', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Heure de début</label>
                <input
                  type="time"
                  value={formulaire.heure_debut}
                  onChange={(e) => changer('heure_debut', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Heure de fin</label>
                <input
                  type="time"
                  value={formulaire.heure_fin}
                  onChange={(e) => changer('heure_fin', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>Tenue</label>
                <input
                  placeholder="ex : Polo - Casquette - Pantalon - Rangers"
                  value={formulaire.tenue}
                  onChange={(e) => changer('tenue', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>Participants extérieurs (pour les formations)</label>
                <input
                  placeholder="ex : AAJB Natation, Personnel Vinicole de Touraine…"
                  value={formulaire.participants_externes}
                  onChange={(e) => changer('participants_externes', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>Informations (départ, RDV, briefing, matériel…)</label>
                <textarea
                  rows={4}
                  placeholder={'ex : Départ 14h30 de Cour-Cheverny - montage PMA PCO\nRDV Briefing 17h30 à Naveil'}
                  value={formulaire.infos}
                  onChange={(e) => changer('infos', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>Véhicules</label>
                <div className="cases">
                  {vehiculesProposes.map((v) => (
                    <label key={v.id}>
                      <input
                        type="checkbox"
                        checked={formulaire.vehicules.includes(v.id)}
                        onChange={() => basculerVehicule(v.id)}
                      />
                      {v.nom}
                    </label>
                  ))}
                </div>
              </div>

              <div className="champ pleine-largeur">
                <div className="cases">
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.convocation_envoyee}
                      onChange={(e) => changer('convocation_envoyee', e.target.checked)}
                    />
                    Convocation envoyée
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.message_rdv}
                      onChange={(e) => changer('message_rdv', e.target.checked)}
                    />
                    Message RDV envoyé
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
