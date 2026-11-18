'use client';

import { Fragment } from 'react';
import { infoType, jourSemaine, dateCourte, horairesTexte } from '../lib/planning';
import { infoRole, grouperParEquipe, verifierEquipe } from '../lib/affectations';
import './tableau-planning.css';

const NB_COLONNES = 13;

const LARGEURS = [
  '92px', '170px', '140px', '115px',
  '118px', '118px', '118px', '118px',
  '115px', '250px', '58px', '58px', '150px',
];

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

function classePresence(a) {
  let c = '';
  if (a.statut_presence === 'EN_ATTENTE') c += ' tp-attente';
  if (a.statut_presence === 'ABSENT') c += ' tp-absent';
  if (a.moi) c += ' tp-moi';
  return c;
}

function alertesEquipes(ev) {
  if (ev.statut === 'ANNULE') return [];
  const avecEquipe = (ev.affectations || []).filter((a) => a.equipe);
  return grouperParEquipe(avecEquipe, (a) => a)
    .map(([numero, liste]) => [numero, verifierEquipe(liste)])
    .filter(([, verif]) => !verif.ok)
    .map(([numero, verif]) => `Éq. ${numero} : ${verif.problemes.join(', ')}`);
}

// ---------- Cellules communes ----------

function CellulePersonne({ a, colSpan }) {
  if (!a) return <td className="tp-vide" colSpan={colSpan} />;
  const role = infoRole(a.role);
  return (
    <td className={'tp-personne' + classePresence(a)} colSpan={colSpan}>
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
  const nb = (ev.affectations || []).length;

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
          <button type="button" onClick={() => actions.inscriptions(ev)}>👥 Inscrits ({nb})</button>
          <button type="button" onClick={() => actions.modifier(ev)}>Modifier</button>
          <button type="button" onClick={() => actions.dupliquer(ev)}>Dupliquer</button>
          <button type="button" onClick={() => actions.supprimer(ev)}>Supprimer</button>
        </div>
      )}
    </td>
  );
}

function CelluleVehicules({ ev, rowSpan }) {
  return (
    <td rowSpan={rowSpan} className="tp-vehicules">
      {(ev.vehicules || []).map((v) => (
        <div key={v}>{v}</div>
      ))}
    </td>
  );
}

// ---------- Bloc d'un événement "classique" (DPS, astreinte, réunion…) ----------

function BlocEvenement({ ev, mode, actions }) {
  const type = infoType(ev.type);
  const affs = ev.affectations || [];

  // Lignes d'équipes (les personnes "hors équipe" qui ont une fonction vont dans les lignes fonctions)
  const pourEquipes = affs.filter((a) => a.equipe || !a.fonction);
  const lignes = [];
  for (const [numero, liste] of grouperParEquipe(pourEquipes, (a) => a)) {
    const places = numero === 0 ? liste : placerEquipe(liste);
    for (const morceau of decouper(places, 4)) {
      lignes.push({ sorte: 'equipe', cellules: completer(morceau, 4) });
    }
  }
  for (const morceau of decouper(affs.filter((a) => a.fonction), 2)) {
    lignes.push({ sorte: 'fonction', cellules: morceau });
  }
  while (lignes.length < 2) lignes.push({ sorte: 'equipe', cellules: [null, null, null, null] });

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
              {ev.titre}
            </td>
          )}
          {i === 0 && (
            <td className="tp-lieu" style={{ background: type.fond, color: type.texte }}>
              {ev.lieu}
            </td>
          )}
          {i === 1 && (
            <td colSpan={2} rowSpan={R - 1} className="tp-sous-titre">
              {ev.lieu_precis && <div className="tp-lieu-precis">{ev.lieu_precis}</div>}
              {ev.participants_externes && <div className="tp-externes">{ev.participants_externes}</div>}
              {ev.tenue && <div className="tp-tenue">(Tenue : {ev.tenue})</div>}
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-horaires">
              {horairesTexte(ev)}
            </td>
          )}

          {ligne.sorte === 'equipe'
            ? ligne.cellules.map((a, j) => <CellulePersonne key={j} a={a} />)
            : ligne.cellules.map((a, j) => (
                <td
                  key={j}
                  colSpan={ligne.cellules.length === 1 ? 4 : 2}
                  className={'tp-fonction' + classePresence(a)}
                >
                  {a.fonction} : <b>{nomExcel(a)}</b>
                  <b>{SYMBOLES[a.statut_presence] || ''}</b>
                </td>
              ))}

          {i === 0 && <CelluleVehicules ev={ev} rowSpan={R} />}
          {i === 0 && (
            <td rowSpan={R} className="tp-infos">
              {ev.infos}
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
    return `${jourSemaine(ev.date_debut)}\n\n${jj} ${mm} ${aaaa}`;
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

  const cellules = [...stagiaires.map((a) => ({ a })), ...externes.map((texte) => ({ texte }))];
  const lignes = decouper(cellules, 5).map((l) => completer(l, 5));
  while (lignes.length < 2) lignes.push([null, null, null, null, null]);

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
              <b>{ev.lieu}</b>
              {ev.lieu_precis && <div className="tp-lieu-precis">{ev.lieu_precis}</div>}
            </td>
          )}
          {i === 0 && (
            <td rowSpan={R} className="tp-horaires">
              {horairesTexte(ev)}
            </td>
          )}
          {i === 0 && (
            <td rowSpan={R} className="tp-f-dates" style={ev.statut === 'ANNULE' ? { background: '#ff0000' } : {}}>
              {datesFormation(ev)}
            </td>
          )}

          {ligne.map((c, j) => {
            if (!c) return <td key={j} className="tp-vide" />;
            if (c.texte) return <td key={j} className="tp-participant">{c.texte}</td>;
            return (
              <td key={j} className={'tp-participant' + classePresence(c.a)}>
                {nomExcel(c.a)} <small>({niveau(c.a)})</small>
                <b>{SYMBOLES[c.a.statut_presence] || ''}</b>
              </td>
            );
          })}

          {i === 0 && <CelluleVehicules ev={ev} rowSpan={R} />}
          {i === 0 && (
            <td rowSpan={R} className="tp-formateurs">
              {formateurs.length > 0 && (
                <div>Encadrement = {formateurs.map(nomExcel).join(' - ')}</div>
              )}
              {ev.tenue && <div className="tp-tenue">(Tenue : {ev.tenue})</div>}
              {ev.infos && <div className="tp-f-infos">{ev.infos}</div>}
              {stagiaires.length > 0 && <div className="tp-f-legende">(1) = PSE1 - (2) = PSE2</div>}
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

/*
  evenements : [{ ...événement, vehicules: ['VPSP 13'], affectations: [{ prenom, nom, role,
                 fonction, equipe, statut_presence, mineur, moi }] }]
  mode : 'admin' (boutons + cases cliquables) ou 'lecture'
*/
export default function TableauPlanning({ titre, evenements, mode = 'lecture', actions = {} }) {
  return (
    <div className="tp-zone">
      <div className="tp-conteneur">
        <table className="tp">
          <colgroup>
            {LARGEURS.map((l, i) => (
              <col key={i} style={{ width: l }} />
            ))}
          </colgroup>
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
              <td colSpan={NB_COLONNES}>{REGLE}</td>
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
