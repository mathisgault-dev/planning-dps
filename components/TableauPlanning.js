'use client';

import { Fragment } from 'react';
import { infoType, jourSemaine, dateCourte, horairesTexte } from '../lib/planning';
import { infoRole, grouperParEquipe, verifierEquipe } from '../lib/affectations';
import './tableau-planning.css';

const NB_COLONNES = 13;

const ENTETES = [
  'DATES', 'MANIFESTATIONS', 'LIEUX', 'HORAIRES',
  "CHEF D'EQUIPE", 'CONDUCTEUR', 'EQUIPIER', 'EQUIPIER',
  'VÉHICULES', 'INFORMATIONS', 'MESS. RDV', 'CONV.', 'DIVERS',
];

const STATUT_EXCEL = {
  CONFIRME: { texte: 'CONFIRME', fond: '#00e600', couleur: '#003300' },
  ANNULE: { texte: 'ANNULE', fond: '#ff0000', couleur: '#3a0000' },
  EN_ATTENTE: { texte: 'EN ATTENTE', fond: '#ffc000', couleur: '#3a2a00' },
  REPORTE: { texte: 'REPORTE', fond: '#bdd7ee', couleur: '#1f4e9e' },
};

const SYMBOLES = { EN_ATTENTE: ' ?', EXCUSE: ' *', ABSENT: ' €' };

const REGLE =
  "Une équipe est composée au minimum de un chef d'équipe et deux secouristes PSE 2 et un secouriste PSE 1, " +
  '(ou trois PSE 2)  //  Un binôme est composé de un PSE 1 et un PSE 2 ou deux PSE 2  //  (1 seul mineur par équipe)';

// ---------- Outils ----------

function nomExcel(a) {
  return `${a.prenom} ${(a.nom || '').charAt(0).toUpperCase()}`;
}

function decouper(liste, taille) {
  const morceaux = [];
  for (let i = 0; i < liste.length; i += taille) morceaux.push(liste.slice(i, i + taille));
  return morceaux;
}

function completer(liste, taille) {
  const r = [...liste];
  while (r.length < taille) r.push(null);
  return r;
}

// Chef d'équipe en 1re colonne, conducteur en 2e, puis les équipiers
function placerEquipe(liste) {
  const reste = [...liste];
  const iChef = reste.findIndex((a) => a.role === 'CH_EQ');
  const chef = iChef >= 0 ? reste.splice(iChef, 1)[0] : null;
  const iCondu = reste.findIndex((a) => a.role === 'CONDU');
  const condu = iCondu >= 0 ? reste.splice(iCondu, 1)[0] : reste.shift() || null;
  return [chef, condu, ...reste];
}

/*
  Places remplies PAR COLONNES.
  Ex : 6 places sur 2 lignes -> colonnes 1, 2 et 3 = places (grises si libres),
       colonne 4 = jaune.
  Sans nb_places : toutes les cases vides sont grises.
*/
function appliquerPlaces(lignes, nbPlaces, largeur) {
  if (nbPlaces == null) {
    return lignes.map((ligne) => ligne.map((c) => c || 'gris'));
  }

  const nbLignes = Math.max(lignes.length, Math.ceil(nbPlaces / largeur));
  while (lignes.length < nbLignes) lignes.push(completer([], largeur));

  return lignes.map((ligne, r) =>
    ligne.map((c, col) => {
      if (c) return c;
      return col * nbLignes + r < nbPlaces ? 'gris' : 'jaune';
    })
  );
}

function classePresence(a) {
  let c = '';
  if (a.statut_presence === 'EN_ATTENTE') c += ' tp-attente';
  if (a.statut_presence === 'ABSENT') c += ' tp-absent';
  if (a.moi) c += ' tp-moi';
  return c;
}

// Personnes qui prennent une place : pas les "fonctions seules" (Resp. Dispositif hors équipe…)
// ni les excusés / absents
function nbOccupees(ev) {
  return (ev.affectations || []).filter(
    (a) =>
      (a.equipe || !a.fonction) &&
      (a.statut_presence === 'INSCRIT' || a.statut_presence === 'EN_ATTENTE')
  ).length;
}

function alertesEquipes(ev) {
  if (ev.statut === 'ANNULE') return [];
  const alertes = [];

  if (ev.nb_places != null && nbOccupees(ev) > ev.nb_places) {
    alertes.push(`${nbOccupees(ev)} inscrits pour ${ev.nb_places} places`);
  }

  if (ev.type !== 'FORMATION') {
    const avecEquipe = (ev.affectations || []).filter((a) => a.equipe);
    grouperParEquipe(avecEquipe, (a) => a).forEach(([numero, liste]) => {
      const verif = verifierEquipe(liste);
      if (!verif.ok) alertes.push(`Éq. ${numero} : ${verif.problemes.join(', ')}`);
    });
  }
  return alertes;
}

// ---------- Cellules communes ----------

function CelluleVide({ sorte }) {
  return <td className={sorte === 'jaune' ? 'tp-hors-places' : 'tp-vide'} />;
}

function CellulePersonne({ a }) {
  if (!a || typeof a === 'string') return <CelluleVide sorte={a} />;
  const role = infoRole(a.role);
  return (
    <td className={'tp-personne' + classePresence(a)}>
      {nomExcel(a)} {role.court && <small>({role.court})</small>}
      <b>{SYMBOLES[a.statut_presence] || ''}</b>
    </td>
  );
}

function CelluleCase({ ev, champ, mode, actions, rowSpan }) {
  const coche = !!ev[champ];
  const classe = 'tp-coche' + (coche ? ' oui' : '');
  return (
    <td rowSpan={rowSpan} className="tp-case">
      {mode === 'admin' ? (
        <button type="button" className={classe} onClick={() => actions.basculerCase(ev, champ)}>
          ✓
        </button>
      ) : (
        <span className={classe}>✓</span>
      )}
    </td>
  );
}

function CelluleDivers({ ev, mode, actions, rowSpan }) {
  const s = STATUT_EXCEL[ev.statut] || STATUT_EXCEL.EN_ATTENTE;
  const alertes = mode === 'admin' ? alertesEquipes(ev) : [];
  const compteur = ev.nb_places != null ? `${nbOccupees(ev)}/${ev.nb_places}` : nbOccupees(ev);

  return (
    <td rowSpan={rowSpan} className="tp-statut" style={{ background: s.fond, color: s.couleur }}>
      <div>{s.texte}</div>

      {alertes.length > 0 && (
        <div className="tp-alertes">
          {alertes.map((t, i) => (
            <div key={i}>⚠️ {t}</div>
          ))}
        </div>
      )}

      {mode === 'admin' && (
        <div className="tp-actions">
          <button type="button" onClick={() => actions.inscriptions(ev)} title="Inscriptions">
            👥 {compteur}
          </button>
          <button type="button" onClick={() => actions.modifier(ev)} title="Modifier">✏️</button>
          <button type="button" onClick={() => actions.dupliquer(ev)} title="Dupliquer">⧉</button>
          <button type="button" onClick={() => actions.supprimer(ev)} title="Supprimer">🗑️</button>
        </div>
      )}
    </td>
  );
}

function CelluleVehicules({ ev, rowSpan }) {
  return (
    <td rowSpan={rowSpan} className="tp-vehicules">
      <div className="tp-vehicules-grille">
        {(ev.vehicules || []).map((v) => (
          <span key={v}>{v}</span>
        ))}
      </div>
    </td>
  );
}

// ---------- Bloc d'un événement "classique" (DPS, astreinte, réunion…) ----------

function BlocEvenement({ ev, mode, actions }) {
  const type = infoType(ev.type);
  const affs = ev.affectations || [];

  // Lignes d'équipes (4 cases par ligne)
  const pourEquipes = affs.filter((a) => a.equipe || !a.fonction);
  let lignesEquipes = [];
  for (const [numero, liste] of grouperParEquipe(pourEquipes, (a) => a)) {
    const places = numero === 0 ? liste : placerEquipe(liste);
    for (const morceau of decouper(places, 4)) lignesEquipes.push(completer(morceau, 4));
  }

  const morceauxFonctions = decouper(affs.filter((a) => a.fonction), 2);

  // Au moins 2 lignes en tout (1 si la bande des consignes est présente)
  const minimum = ev.consignes ? 1 : 2;
  while (lignesEquipes.length + morceauxFonctions.length < minimum) {
    lignesEquipes.push(completer([], 4));
  }
  lignesEquipes = appliquerPlaces(lignesEquipes, ev.nb_places, 4);

  const lignes = lignesEquipes.map((cellules) => ({ sorte: 'equipe', cellules }));
  for (const morceau of morceauxFonctions) lignes.push({ sorte: 'fonction', cellules: morceau });
  if (ev.consignes) lignes.push({ sorte: 'consigne' });

  const R = lignes.length;
  const [aaaa, mm, jj] = ev.date_debut.split('-');
  const classeLigne = ev.statut === 'ANNULE' ? 'tp-annule' : '';

  return (
    <>
      {lignes.map((ligne, i) => (
        <tr key={i} className={classeLigne}>
          {i === 0 && (
            <td rowSpan={R} className="tp-date">
              <div className="tp-date-boites">
                <span className="tp-jour">{jj}</span>
                <span>{mm}.</span>
                <span className="tp-annee">{aaaa.slice(2)}</span>
              </div>
              <div className="tp-semaine">{jourSemaine(ev.date_debut)}</div>
              {ev.date_fin && (
                <div className="tp-au">
                  au {jourSemaine(ev.date_fin)} {dateCourte(ev.date_fin)}
                </div>
              )}
            </td>
          )}

          {i === 0 && (
            <td className="tp-manif" style={{ background: type.fond, color: type.texte }}>
              <div className="tp-txt court">{ev.titre}</div>
            </td>
          )}
          {i === 0 && (
            <td className="tp-lieu" style={{ background: type.fond, color: type.texte }}>
              {ev.lieu}
            </td>
          )}
          {i === 1 && (
            <td colSpan={2} rowSpan={R - 1} className="tp-sous-titre">
              <div className="tp-txt moyen">
                {ev.lieu_precis && <div className="tp-lieu-precis">{ev.lieu_precis}</div>}
                {ev.participants_externes && <div className="tp-externes">{ev.participants_externes}</div>}
                {ev.tenue && <div className="tp-tenue">(Tenue : {ev.tenue})</div>}
              </div>
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-horaires">
              {horairesTexte(ev)}
            </td>
          )}

          {ligne.sorte === 'equipe' &&
            ligne.cellules.map((a, j) => <CellulePersonne key={j} a={a} />)}

          {ligne.sorte === 'fonction' &&
            ligne.cellules.map((a, j) => (
              <td
                key={j}
                colSpan={ligne.cellules.length === 1 ? 4 : 2}
                className={'tp-fonction' + classePresence(a)}
              >
                {a.fonction} : <b>{nomExcel(a)}</b>
                <b>{SYMBOLES[a.statut_presence] || ''}</b>
              </td>
            ))}

          {ligne.sorte === 'consigne' && (
            <td colSpan={4} className="tp-consigne">
              <div className="tp-txt long">{ev.consignes}</div>
            </td>
          )}

          {i === 0 && <CelluleVehicules ev={ev} rowSpan={R} />}
          {i === 0 && (
            <td rowSpan={R} className="tp-infos">
              <div className="tp-txt moyen" style={{ margin: 0 }}>{ev.infos}</div>
            </td>
          )}
          {i === 0 && <CelluleCase ev={ev} champ="message_rdv" mode={mode} actions={actions} rowSpan={R} />}
          {i === 0 && (
            <CelluleCase ev={ev} champ="convocation_envoyee" mode={mode} actions={actions} rowSpan={R} />
          )}
          {i === 0 && <CelluleDivers ev={ev} mode={mode} actions={actions} rowSpan={R} />}
        </tr>
      ))}
    </>
  );
}

// ---------- Bloc d'une formation (bande grise + participants cyan) ----------

function datesFormation(ev) {
  if (!ev.date_fin) {
    const [aaaa, mm, jj] = ev.date_debut.split('-');
    return `${jourSemaine(ev.date_debut)}\n${jj} ${mm} ${aaaa}`;
  }
  return `Du ${jourSemaine(ev.date_debut)} ${dateCourte(ev.date_debut)}\nau ${jourSemaine(ev.date_fin)} ${dateCourte(ev.date_fin)}`;
}

function BlocFormation({ ev, mode, actions }) {
  const affs = ev.affectations || [];
  const estFormateur = (a) => a.role === 'FORMATEUR' || (a.fonction && /form/i.test(a.fonction));
  const formateurs = affs.filter(estFormateur);
  const stagiaires = affs.filter((a) => !estFormateur(a));
  const externes = (ev.participants_externes || '')
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter(Boolean);

  // 5 cases par ligne
  const cellules = [...stagiaires.map((a) => ({ a })), ...externes.map((texte) => ({ texte }))];
  let grille = decouper(cellules, 5).map((l) => completer(l, 5));

  const minimum = ev.consignes ? 1 : 2;
  while (grille.length < minimum) grille.push(completer([], 5));
  grille = appliquerPlaces(grille, ev.nb_places, 5);

  const lignes = grille.map((cellules) => ({ sorte: 'participants', cellules }));
  if (ev.consignes) lignes.push({ sorte: 'consigne' });

  const R = lignes.length;
  const classeLigne = ev.statut === 'ANNULE' ? 'tp-annule' : '';

  const niveau = (a) => {
    if (a.role === 'PSE1') return '1';
    if (a.role === 'PSE2' || a.role === 'CH_EQ') return '2';
    return infoRole(a.role).court;
  };

  return (
    <>
      <tr className="tp-entete-formation">
        <th>LIEU</th>
        <th>HORAIRES</th>
        <th>DATES</th>
        <th colSpan={5}>PARTICIPANTS &nbsp;&nbsp; {ev.titre}</th>
        <th>VEHICULE(S)</th>
        <th>FORMATEUR(S)</th>
        <th colSpan={2}></th>
        <th>DIVERS</th>
      </tr>

      {lignes.map((ligne, i) => (
        <tr key={i} className={classeLigne}>
          {i === 0 && (
            <td rowSpan={R} className="tp-f-lieu">
              <div className="tp-txt court">
                <b>{ev.lieu}</b>
                {ev.lieu_precis && <div className="tp-lieu-precis">{ev.lieu_precis}</div>}
              </div>
            </td>
          )}
          {i === 0 && (
            <td rowSpan={R} className="tp-horaires">
              {horairesTexte(ev)}
            </td>
          )}
          {i === 0 && (
            <td rowSpan={R} className="tp-f-dates" style={ev.statut === 'ANNULE' ? { background: '#ff0000' } : {}}>
              <div className="tp-txt">{datesFormation(ev)}</div>
            </td>
          )}

          {ligne.sorte === 'participants' &&
            ligne.cellules.map((c, j) => {
              if (typeof c === 'string') return <CelluleVide key={j} sorte={c} />;
              if (c.texte) return <td key={j} className="tp-participant">{c.texte}</td>;
              return (
                <td key={j} className={'tp-participant' + classePresence(c.a)}>
                  {nomExcel(c.a)} <small>({niveau(c.a)})</small>
                  <b>{SYMBOLES[c.a.statut_presence] || ''}</b>
                </td>
              );
            })}

          {ligne.sorte === 'consigne' && (
            <td colSpan={5} className="tp-consigne">
              <div className="tp-txt long">{ev.consignes}</div>
            </td>
          )}

          {i === 0 && <CelluleVehicules ev={ev} rowSpan={R} />}
          {i === 0 && (
            <td rowSpan={R} className="tp-formateurs">
              <div className="tp-txt moyen" style={{ margin: 0 }}>
                {formateurs.length > 0 && (
                  <div>Encadrement = {formateurs.map(nomExcel).join(' - ')}</div>
                )}
                {ev.tenue && <div className="tp-tenue">(Tenue : {ev.tenue})</div>}
                {ev.infos && <div className="tp-f-infos">{ev.infos}</div>}
                {stagiaires.length > 0 && <div className="tp-f-legende">(1) = PSE1 - (2) = PSE2</div>}
              </div>
            </td>
          )}
          {i === 0 && <CelluleCase ev={ev} champ="message_rdv" mode={mode} actions={actions} rowSpan={R} />}
          {i === 0 && (
            <CelluleCase ev={ev} champ="convocation_envoyee" mode={mode} actions={actions} rowSpan={R} />
          )}
          {i === 0 && <CelluleDivers ev={ev} mode={mode} actions={actions} rowSpan={R} />}
        </tr>
      ))}
    </>
  );
}

// ---------- Tableau complet ----------

export default function TableauPlanning({ titre, evenements, mode = 'lecture', actions = {} }) {
  return (
    <div className="tp-zone">
      <div className="tp-conteneur">
        <table className="tp">
          <tbody>
            {titre && (
              <tr className="tp-titre-mois">
                <td colSpan={NB_COLONNES}>{titre}</td>
              </tr>
            )}
            <tr className="tp-entetes">
              {ENTETES.map((t, i) => (
                <th key={i}>{t}</th>
              ))}
            </tr>

            {evenements.length === 0 && (
              <tr>
                <td colSpan={NB_COLONNES} className="tp-aucun">Aucun événement</td>
              </tr>
            )}

            {evenements.map((ev, i) => (
              <Fragment key={ev.id}>
                {i > 0 && (
                  <tr className="tp-separateur">
                    <td colSpan={NB_COLONNES} />
                  </tr>
                )}
                {ev.type === 'FORMATION' ? (
                  <BlocFormation ev={ev} mode={mode} actions={actions} />
                ) : (
                  <BlocEvenement ev={ev} mode={mode} actions={actions} />
                )}
              </Fragment>
            ))}

            <tr className="tp-separateur">
              <td colSpan={NB_COLONNES} />
            </tr>
            <tr className="tp-regle">
              <td colSpan={NB_COLONNES}>
                <div className="tp-txt regle">{REGLE}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="tp-legende">
        <span style={{ background: '#dce6f1', color: '#2f6eba' }}>Inscrit présent</span>
        <span>* excusé</span>
        <span style={{ color: '#e00000' }}>€ Absent</span>
        <span style={{ background: '#ffc000' }}>? En attente</span>
        <span style={{ background: '#ffc000' }}>DPS Hors Dpt</span>
        <span style={{ background: '#f8cbad' }}>Mission Préfecture</span>
      </div>
    </div>
  );
}
