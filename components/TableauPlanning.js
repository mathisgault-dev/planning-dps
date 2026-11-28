'use client';

import { Fragment } from 'react';
import {
  infoType,
  estFormation,
  jourSemaine,
  dateCourte,
  horairesTexte,
  heure,
  couleurCircuit,
} from '../lib/planning';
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

// Couleur des cases Manifestation / Lieu pour un DPS hors département
const FOND_HORS_DEPARTEMENT = '#ffc000';

// Couleur turquoise des missions préfecture et jurys d'examen
const FOND_PREFECTURE = '#4bc8d4';

// Couleur de la majorité des cases selon le type
const FOND_FORMATION = '#ffff00'; // jaune
const FOND_REUNION = '#fce4d6'; // pêche
const FOND_ASSOCIATIF = '#ccc0da'; // lavande
const FOND_PREPARATION = '#fff2cc'; // crème
const FOND_CEREMONIE = '#f2f2f2'; // gris clair (cérémonie, défilé)

// Assemblée générale : crème, texte bleu gras, trait bleu épais
const FOND_AG = '#fff2cc';
const BLEU_AG = '#0000cc';
const BORDURE_AG = '3px solid #0022ee';

// Galette + vœux du président : vert clair, titre rouge
const FOND_GALETTE = '#e2efda';
const NB_PAR_LIGNE_GALETTE = 5;

// Défilés du 13 et du 14 juillet : bleu clair
const FOND_DEFILE_JUILLET = '#c5d9f1';

// Trail des Châteaux et Marathon de Cheverny : grande case verte, véhicules en bleu
const FOND_TRAIL = '#a9d18e';
const BLEU_VEHICULES_TRAIL = '#2f5597';

// Renforts (ex : FFSS 89) : jaune pâle, texte orange
const FOND_RENFORT = '#ffe699';
const ORANGE_RENFORT = '#e69138';

// Astreinte : nom / lieu en vert, bandeau violet foncé en dessous
const FOND_ASTREINTE = '#92d050';
const FOND_BANDEAU_ASTREINTE = '#7030a0';

// Couleurs du drapeau
const BLEU_FRANCE = '#0033cc';
const ROUGE_FRANCE = '#e00000';

// Grand drapeau de la date (cérémonie, défilé)
const BLEU_DRAPEAU = '#4472c4';
const ROUGE_DRAPEAU = '#ff0000';

// Types sans vérification des équipes de secours
const TYPES_SANS_VERIF_EQUIPE = [
  'REUNION', 'EVENEMENT_ASSO', 'PREPARATION_DPS', 'CEREMONIE', 'DEFILE',
  'ASSEMBLEE_GENERALE', 'GALETTE', 'DEFILE_13', 'DEFILE_14',
];

const SYMBOLES = { EN_ATTENTE: ' ?', EXCUSE: ' *', ABSENT: ' €' };

// ---------- Couleurs des fonctions (bien distinctes des couleurs des secouristes) ----------

const COULEURS_FONCTIONS = {
  dispositif: '#b4a7d6', // violet     : Resp. Dispositif, Resp. Adj. Dispositif
  poste: '#93c47d', // vert franc : Chef de poste, Chef P.M.A., Resp. P.M.A.
  secretariat: '#ea9999', // rose       : Secrétaire P.M.A., Secrétariat
  conducteur: '#6fa8dc', // bleu       : Conducteur Médecin
  medecin: '#c4dfb3', // vert tendre : Dr, Médecin, Cond. Dr
  formation: '#cc9966', // brun clair : Formateur, Aide formateur
  jury: '#76a5af', // bleu canard : Jury d'examen
  autre: '#b7b7b7', // gris moyen : toute autre fonction
};

// Reconnaît le groupe d'une fonction d'après son nom (sans accents, sans points)
function couleurFonction(fonction) {
  const t = (fonction || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\./g, '');

  if (t.includes('conducteur')) return COULEURS_FONCTIONS.conducteur;
  if (/(^|\s)dr(\s|$)/.test(t) || t.includes('medecin') || t.includes('docteur')) {
    return COULEURS_FONCTIONS.medecin;
  }
  if (t.includes('secr')) return COULEURS_FONCTIONS.secretariat;
  if (t.includes('dispositif')) return COULEURS_FONCTIONS.dispositif;
  if (t.includes('jury')) return COULEURS_FONCTIONS.jury;
  if (t.includes('form')) return COULEURS_FONCTIONS.formation;
  if (t.includes('poste') || t.includes('pma')) return COULEURS_FONCTIONS.poste;
  return COULEURS_FONCTIONS.autre;
}

// Formateur encadrant = rôle "Formateur" ou fonction contenant "form" (Formateur, Aide formateur)
function estFormateur(a) {
  return a.role === 'FORMATEUR' || (a.fonction && /form/i.test(a.fonction));
}

function estPresent(a) {
  return a.statut_presence === 'INSCRIT' || a.statut_presence === 'EN_ATTENTE';
}

// Horaires avec un éventuel 2e créneau (ex : matin + après-midi)
function horairesComplets(ev) {
  const h1 = horairesTexte(ev);
  const h2 = horairesTexte({ heure_debut: ev.heure_debut_2, heure_fin: ev.heure_fin_2 });
  return h2 ? `${h1}\n${h2}` : h1;
}

// "Participants extérieurs" du formulaire -> une case par nom
function participantsExterieurs(ev) {
  return (ev.participants_externes || '')
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((texte) => ({
      prenom: texte,
      nom: '',
      texteLibre: true,
      role: 'AUTRE',
      fonction: null,
      equipe: null,
      statut_presence: 'INSCRIT',
    }));
}

// Ajoute les participants extérieurs à la suite des équipes (4 cases par ligne)
function ajouterExterieurs(lignesEquipes, exterieurs) {
  if (exterieurs.length === 0) return;
  const derniere = lignesEquipes[lignesEquipes.length - 1];
  const aPlacer = [...exterieurs];
  if (derniere) {
    for (let k = 0; k < derniere.length && aPlacer.length > 0; k++) {
      if (!derniere[k]) derniere[k] = aPlacer.shift();
    }
  }
  for (const morceau of decouper(aPlacer, 4)) lignesEquipes.push(completer(morceau, 4));
}

// Personnes d'un défilé : présents (et participants extérieurs) d'abord, excusés / absents ensuite
function personnesDefile(ev) {
  const triees = grouperParEquipe(ev.affectations || [], (a) => a).flatMap(([, liste]) => liste);
  return [
    ...triees.filter(estPresent),
    ...participantsExterieurs(ev),
    ...triees.filter((a) => !estPresent(a)),
  ];
}

// Bande du bas d'un défilé : consigne + tenue
function texteBasDefile(ev) {
  return [ev.consignes, ev.tenue ? `Tenue : ${ev.tenue}` : null].filter(Boolean).join(' - ');
}

// "(Préfecture)" en bleu, blanc, rouge
function MotPrefecture() {
  return (
    <span className="tp-prefecture">
      <span style={{ color: BLEU_FRANCE }}>(Pré</span>
      <span style={{ color: '#ffffff' }}>fec</span>
      <span style={{ color: ROUGE_FRANCE }}>ture)</span>
    </span>
  );
}

// Met "en convoi" en rouge, gras et souligné
function surlignerConvoi(texte) {
  return texte.split(/(en convoi)/i).map((morceau, i) =>
    /^en convoi$/i.test(morceau) ? (
      <span key={i} style={{ color: '#e00000', fontWeight: 700, textDecoration: 'underline', fontSize: 16 }}>
        {morceau}
      </span>
    ) : (
      <Fragment key={i}>{morceau}</Fragment>
    )
  );
}

/*
  Texte en diagonale (défilé du 13 juillet).
  La zone est calculée à la taille du texte UNE FOIS tourné,
  donc la case s'agrandit et rien ne déborde.
  Un texte long sur une seule ligne est coupé en 2 lignes automatiquement.
*/
function TexteDiagonale({ texte }) {
  let lignes = texte.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lignes.length === 1 && lignes[0].length > 18) {
    const mots = lignes[0].split(' ');
    const milieu = Math.ceil(mots.length / 2);
    lignes = [mots.slice(0, milieu).join(' '), mots.slice(milieu).join(' ')];
  }

  const taille = 12; // taille du texte en px
  const angle = 40; // inclinaison en degrés
  const rad = (angle * Math.PI) / 180;

  const plusLongue = Math.max(...lignes.map((l) => l.length));
  const largeurTexte = plusLongue * taille * 0.58;
  const hauteurTexte = lignes.length * taille * 1.25;

  // Taille du rectangle qui contient le texte tourné
  const largeur = largeurTexte * Math.cos(rad) + hauteurTexte * Math.sin(rad);
  const hauteur = largeurTexte * Math.sin(rad) + hauteurTexte * Math.cos(rad);

  return (
    <div
      style={{
        position: 'relative',
        width: Math.ceil(largeur) + 12,
        height: Math.ceil(hauteur) + 12,
        margin: '0 auto',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) rotate(-${angle}deg)`,
          fontSize: taille,
          lineHeight: 1.25,
          whiteSpace: 'pre',
          textAlign: 'center',
        }}
      >
        {lignes.join('\n')}
      </div>
    </div>
  );
}

// ---------- Trail des Châteaux : circuits en couleur ----------

// Colonne HORAIRES : un cadre par circuit ("1er Circuit : / 07h30 à 18h00 / 1 équipe de 3 / (lieu)")
function HorairesCircuits({ circuits }) {
  return (
    <div>
      {circuits.map((c, k) => {
        const horaires = c.debut && c.fin ? `${heure(c.debut)}  à  ${heure(c.fin)}` : heure(c.debut);
        const lignes = [
          c.nom ? `${c.nom} :` : '',
          horaires,
          c.equipe,
          c.lieu_court ? `(${c.lieu_court})` : '',
        ].filter(Boolean);
        return (
          <div
            key={k}
            className="tp-txt"
            style={{
              color: couleurCircuit(k),
              padding: '12px 6px',
              borderBottom: k < circuits.length - 1 ? '1px solid #999' : 'none',
            }}
          >
            {lignes.join('\n')}
          </div>
        );
      })}
    </div>
  );
}

// Colonne INFORMATIONS : RDV de chaque circuit (noir) + lieu (en couleur), puis les infos
function InfosCircuits({ circuits, infos }) {
  return (
    <div style={{ textAlign: 'left' }}>
      {circuits.map(
        (c, k) =>
          (c.rdv || c.lieu) && (
            <div key={k} style={{ marginBottom: 14 }}>
              {c.rdv && <div className="tp-txt">{c.rdv}</div>}
              {c.lieu && (
                <div className="tp-txt" style={{ color: couleurCircuit(k) }}>
                  ({c.lieu})
                </div>
              )}
            </div>
          )
      )}
      {infos && <div className="tp-txt">{infos}</div>}
    </div>
  );
}

/*
  Date :
  - 'simple'   : 24 01. 26
  - 'drapeau'  : petites cases bleu / blanc / rouge (préfecture, jury, astreinte)
  - 'grand'    : grand drapeau sur toute la largeur (cérémonie, défilé)
*/
function DateEvenement({ ev, style }) {
  const [aaaa, mm, jj] = ev.date_debut.split('-');

  if (style === 'grand') {
    const bande = { flex: 1, padding: '6px 0', fontWeight: 700, color: '#000' };
    return (
      <div style={{ display: 'flex', width: '100%', minWidth: 72 }}>
        <span style={{ ...bande, background: BLEU_DRAPEAU }}>{jj}</span>
        <span style={{ ...bande, background: '#ffffff' }}>{mm}.</span>
        <span style={{ ...bande, background: ROUGE_DRAPEAU }}>{aaaa.slice(2)}</span>
      </div>
    );
  }

  return (
    <div className="tp-date-boites">
      {style === 'drapeau' ? (
        <>
          <span className="tp-jour">{jj}</span>
          <span className="tp-mois-blanc">{mm}</span>
          <span className="tp-annee">{aaaa.slice(2)}</span>
        </>
      ) : (
        <>
          <span>{jj}</span>
          <span>{mm}.</span>
          <span>{aaaa.slice(2)}</span>
        </>
      )}
    </div>
  );
}

// ---------- Outils ----------

// Membre : "Thibault J" — Renfort : "FFSS 89" — Participant extérieur : texte tel quel
function nomExcel(a) {
  if (a.externe) return a.externe;
  if (a.texteLibre) return a.prenom;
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
  if (a.externe) c += ' tp-externe';
  if (a.statut_presence === 'EN_ATTENTE') c += ' tp-attente';
  if (a.statut_presence === 'EXCUSE') c += ' tp-excuse';
  if (a.statut_presence === 'ABSENT') c += ' tp-absent';
  if (a.moi) c += ' tp-moi';
  return c;
}

// Places occupées : inscrits (sauf "fonctions seules", formateurs encadrants,
// excusés / absents) + participants extérieurs
function nbOccupees(ev) {
  const inscrits = (ev.affectations || []).filter(
    (a) =>
      (a.equipe || !a.fonction) &&
      !(ev.type === 'MARATHON_CHEVERNY' && a.fonction) &&
      !(estFormation(ev) && estFormateur(a)) &&
      estPresent(a)
  ).length;
  return inscrits + participantsExterieurs(ev).length;
}

function alertesEquipes(ev) {
  if (ev.statut === 'ANNULE') return [];
  const alertes = [];

  if (ev.nb_places != null && nbOccupees(ev) > ev.nb_places) {
    alertes.push(`${nbOccupees(ev)} inscrits pour ${ev.nb_places} places`);
  }

  if (!estFormation(ev) && !TYPES_SANS_VERIF_EQUIPE.includes(ev.type)) {
    // Marathon : les fonctions ont un numéro d'équipe pour être regroupées, on ne les vérifie pas
    const avecEquipe = (ev.affectations || []).filter(
      (a) => a.equipe && !(ev.type === 'MARATHON_CHEVERNY' && a.fonction)
    );
    grouperParEquipe(avecEquipe, (a) => a).forEach(([numero, liste]) => {
      const verif = verifierEquipe(liste);
      if (!verif.ok) alertes.push(`Éq. ${numero} : ${verif.problemes.join(', ')}`);
    });
  }
  return alertes;
}

// ---------- Cellules communes ----------

// couleurHorsPlaces : remplace le jaune (ex : turquoise pour la préfecture)
function CelluleVide({ sorte, couleurHorsPlaces }) {
  if (sorte === 'jaune' && couleurHorsPlaces) {
    return (
      <td className="tp-vide" style={{ background: couleurHorsPlaces, borderColor: couleurHorsPlaces }} />
    );
  }
  return <td className={sorte === 'jaune' ? 'tp-hors-places' : 'tp-vide'} />;
}

function CellulePersonne({ a, couleurHorsPlaces }) {
  if (!a || typeof a === 'string') return <CelluleVide sorte={a} couleurHorsPlaces={couleurHorsPlaces} />;
  const role = infoRole(a.role);
  return (
    <td className={'tp-personne' + classePresence(a)}>
      {nomExcel(a)} {role.court && <small>({role.court})</small>}
      <b className="tp-symbole">{SYMBOLES[a.statut_presence] || ''}</b>
    </td>
  );
}

function CelluleFonction({ a, colSpan }) {
  return (
    <td
      colSpan={colSpan}
      className={'tp-fonction' + classePresence(a)}
      style={{ background: couleurFonction(a.fonction) }}
    >
      {a.fonction} : <b>{nomExcel(a)}</b>
      <b className="tp-symbole">{SYMBOLES[a.statut_presence] || ''}</b>
    </td>
  );
}

// styleSup : style en plus (ex : bordure bleue de l'assemblée générale)
function CelluleCase({ ev, champ, mode, actions, rowSpan, styleSup }) {
  const coche = !!ev[champ];
  const classe = 'tp-coche' + (coche ? ' oui' : '');
  return (
    <td rowSpan={rowSpan} className="tp-case" style={styleSup}>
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

function CelluleDivers({ ev, mode, actions, rowSpan, styleSup }) {
  const s = STATUT_EXCEL[ev.statut] || STATUT_EXCEL.EN_ATTENTE;
  const alertes = mode === 'admin' ? alertesEquipes(ev) : [];
  const compteur = ev.nb_places != null ? `${nbOccupees(ev)}/${ev.nb_places}` : nbOccupees(ev);

  return (
    <td
      rowSpan={rowSpan}
      className="tp-statut"
      style={{ background: s.fond, color: s.couleur, ...(styleSup || {}) }}
    >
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

// afficherAucun : écrit "Aucun" quand il n'y a pas de véhicule (cérémonie, défilé)
function CelluleVehicules({ ev, rowSpan, fond, afficherAucun }) {
  const liste = ev.vehicules || [];
  return (
    <td rowSpan={rowSpan} className="tp-vehicules" style={fond ? { background: fond } : {}}>
      {liste.length === 0 && afficherAucun ? (
        <span style={{ fontSize: 15 }}>Aucun</span>
      ) : (
        <div className="tp-vehicules-grille">
          {liste.map((v) => (
            <span key={v}>{v}</span>
          ))}
        </div>
      )}
    </td>
  );
}

// Véhicules les uns sous les autres, en bleu gras (trail, marathon)
function CelluleVehiculesColonne({ ev, rowSpan }) {
  return (
    <td
      rowSpan={rowSpan}
      style={{ color: BLEU_VEHICULES_TRAIL, fontWeight: 700, fontSize: 15, padding: '4px 12px' }}
    >
      {(ev.vehicules || []).map((v) => (
        <div key={v}>{v}</div>
      ))}
    </td>
  );
}

// ---------- Bloc ASSEMBLÉE GÉNÉRALE (une seule ligne, grande case centrale) ----------

function BlocAssemblee({ ev, mode, actions }) {
  const annule = ev.statut === 'ANNULE';
  const [aaaa, mm, jj] = ev.date_debut.split('-');

  const bords = { borderTop: BORDURE_AG, borderBottom: BORDURE_AG };
  const base = { background: FOND_AG, color: BLEU_AG, fontWeight: 700, ...bords };

  // Grande case : "Lieu précis   -   Informations"
  const texteCentral = [ev.lieu_precis, ev.infos].filter(Boolean).join('   -   ');

  return (
    <tr className={annule ? 'tp-annule' : ''}>
      <td className="tp-date" style={annule ? { ...base, background: '#ff0000' } : base}>
        <div>
          {jj} {mm}. {aaaa.slice(2)}
        </div>
        <div className="tp-semaine">{jourSemaine(ev.date_debut)}</div>
      </td>

      <td className="tp-manif" style={base}>
        <div className="tp-txt">{ev.titre}</div>
      </td>

      <td className="tp-lieu" style={base}>
        {ev.lieu}
      </td>

      <td className="tp-horaires" style={base}>
        <div className="tp-txt">{horairesComplets(ev)}</div>
      </td>

      <td colSpan={6} style={{ ...base, fontSize: 22, padding: '6px 14px' }}>
        <div className="tp-txt">{texteCentral}</div>
      </td>

      <CelluleCase ev={ev} champ="message_rdv" mode={mode} actions={actions} styleSup={base} />
      <CelluleCase ev={ev} champ="convocation_envoyee" mode={mode} actions={actions} styleSup={base} />
      <CelluleDivers ev={ev} mode={mode} actions={actions} styleSup={bords} />
    </tr>
  );
}

// ---------- Bloc GALETTE + VŒUX DU PRÉSIDENT (titre rouge + grille de participants) ----------

function BlocGalette({ ev, mode, actions }) {
  const annule = ev.statut === 'ANNULE';
  const base = { background: FOND_GALETTE };

  // Tous les participants (membres, renforts, participants extérieurs), triés par rôle
  const toutes = grouperParEquipe(ev.affectations || [], (a) => a).flatMap(([, liste]) => liste);
  const participants = [...toutes, ...participantsExterieurs(ev)];

  let grille = decouper(participants, NB_PAR_LIGNE_GALETTE).map((l) => completer(l, NB_PAR_LIGNE_GALETTE));
  while (grille.length < 2) grille.push(completer([], NB_PAR_LIGNE_GALETTE));
  grille = appliquerPlaces(grille, ev.nb_places, NB_PAR_LIGNE_GALETTE);

  // Invités (renforts ou participants extérieurs) : en bleu avec "(invité)"
  const estInvite = (a) => !!a.externe || !!a.texteLibre;

  // Les 5 colonnes se partagent toute la largeur
  const largeurColonne = `${100 / NB_PAR_LIGNE_GALETTE}%`;

  return (
    <tr className={annule ? 'tp-annule' : ''}>
      <td className="tp-date" style={annule ? {} : base}>
        <DateEvenement ev={ev} style="simple" />
        <div className="tp-semaine" style={{ marginTop: 12 }}>
          {jourSemaine(ev.date_debut)}
        </div>
      </td>

      <td className="tp-manif" style={base}>
        <div className="tp-txt">{ev.titre}</div>
      </td>

      <td className="tp-lieu" style={base}>
        {ev.lieu}
      </td>

      <td className="tp-horaires" style={base}>
        <div className="tp-txt">{horairesComplets(ev)}</div>
      </td>

      {/* Grande zone : titre rouge + grille des participants */}
      <td colSpan={6} style={{ padding: 0, verticalAlign: 'top' }}>
        <table className="tp-interne" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            <tr>
              <td
                colSpan={NB_PAR_LIGNE_GALETTE}
                style={{ background: FOND_GALETTE, color: '#e00000', fontSize: 18, padding: '3px 8px' }}
              >
                <span style={{ float: 'left' }}>👑</span>
                {ev.lieu_precis}
                <span style={{ float: 'right' }}>👑</span>
              </td>
            </tr>

            {grille.map((ligne, i) => (
              <tr key={i}>
                {ligne.map((c, j) => {
                  if (typeof c === 'string') {
                    return (
                      <td
                        key={j}
                        className={c === 'jaune' ? 'tp-hors-places' : 'tp-vide'}
                        style={{ width: largeurColonne }}
                      />
                    );
                  }
                  if (estInvite(c)) {
                    return (
                      <td
                        key={j}
                        className={'tp-personne' + (c.statut_presence === 'EXCUSE' ? ' tp-excuse' : '')}
                        style={{ color: '#0033cc', width: largeurColonne }}
                      >
                        {nomExcel(c)} <small style={{ color: '#0033cc' }}>(invité)</small>
                        <b className="tp-symbole">{SYMBOLES[c.statut_presence] || ''}</b>
                      </td>
                    );
                  }
                  const role = infoRole(c.role);
                  return (
                    <td
                      key={j}
                      className={'tp-personne' + classePresence(c)}
                      style={{ width: largeurColonne }}
                    >
                      {nomExcel(c)} {role.court && <small>({role.court})</small>}
                      <b className="tp-symbole">{SYMBOLES[c.statut_presence] || ''}</b>
                    </td>
                  );
                })}
              </tr>
            ))}

            {ev.consignes && (
              <tr>
                <td colSpan={NB_PAR_LIGNE_GALETTE} className="tp-consigne">
                  <div className="tp-txt long">{ev.consignes}</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </td>

      <CelluleCase ev={ev} champ="message_rdv" mode={mode} actions={actions} />
      <CelluleCase ev={ev} champ="convocation_envoyee" mode={mode} actions={actions} />
      <CelluleDivers ev={ev} mode={mode} actions={actions} />
    </tr>
  );
}

// ---------- Bloc DÉFILÉ DU 13 JUILLET (2 colonnes de secouristes + texte en diagonale) ----------

function BlocDefile13({ ev, mode, actions }) {
  const annule = ev.statut === 'ANNULE';
  const base = { background: FOND_DEFILE_JUILLET };

  const liste = personnesDefile(ev);

  // 2 colonnes, remplies de haut en bas (colonne 1 puis colonne 2)
  let nbLignes = Math.max(2, Math.ceil(liste.length / 2));
  if (ev.nb_places != null) nbLignes = Math.max(nbLignes, Math.ceil(ev.nb_places / 2));
  let grille = Array.from({ length: nbLignes }, (_, r) => [liste[r] || null, liste[nbLignes + r] || null]);
  grille = appliquerPlaces(grille, ev.nb_places, 2);

  const texteBas = texteBasDefile(ev);
  const R = nbLignes + (texteBas ? 1 : 0);

  // Véhicules par paires : "V.P.S.T.T. | Remorque Quad"
  const lignesVehicules = decouper(ev.vehicules || [], 2).map((paire) => paire.join('  |  '));

  return (
    <>
      {grille.map((ligne, i) => (
        <tr key={i} className={annule ? 'tp-annule' : ''}>
          {i === 0 && (
            <td
              rowSpan={R}
              className="tp-date"
              style={annule ? {} : { ...base, padding: 0, verticalAlign: 'top' }}
            >
              <DateEvenement ev={ev} style="grand" />
              <div className="tp-semaine" style={{ padding: '10px 4px' }}>
                {jourSemaine(ev.date_debut)}
              </div>
            </td>
          )}

          {i === 0 && (
            <td className="tp-manif" style={base}>
              <div className="tp-txt">{ev.titre}</div>
            </td>
          )}
          {i === 0 && (
            <td className="tp-lieu" style={base}>
              {ev.lieu}
            </td>
          )}
          {i === 1 && (
            <td colSpan={2} rowSpan={R - 1} className="tp-sous-titre" style={base}>
              {ev.lieu_precis && <div className="tp-lieu-precis tp-txt">{ev.lieu_precis}</div>}
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-horaires" style={base}>
              <div className="tp-txt">{horairesComplets(ev)}</div>
              {ev.note_horaires && (
                <div className="tp-txt" style={{ color: '#1f6fbf', fontSize: 12, marginTop: 10 }}>
                  {ev.note_horaires}
                </div>
              )}
            </td>
          )}

          {ligne.map((a, j) => (
            <CellulePersonne key={j} a={a} />
          ))}

          {i === 0 && (
            <td
              rowSpan={nbLignes}
              style={{ ...base, padding: 4, overflow: 'hidden', verticalAlign: 'middle' }}
            >
              {ev.note_diagonale && <TexteDiagonale texte={ev.note_diagonale} />}
            </td>
          )}

          {i === 0 && (
            <td colSpan={2} rowSpan={nbLignes} style={{ ...base, fontSize: 13 }}>
              {lignesVehicules.map((texte, k) => (
                <div key={k} style={{ padding: '10px 6px' }}>
                  {texte}
                </div>
              ))}
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-infos" style={base}>
              <div className="tp-txt" style={{ margin: 0 }}>{ev.infos}</div>
            </td>
          )}
          {i === 0 && <CelluleCase ev={ev} champ="message_rdv" mode={mode} actions={actions} rowSpan={R} />}
          {i === 0 && (
            <CelluleCase ev={ev} champ="convocation_envoyee" mode={mode} actions={actions} rowSpan={R} />
          )}
          {i === 0 && <CelluleDivers ev={ev} mode={mode} actions={actions} rowSpan={R} />}
        </tr>
      ))}

      {texteBas && (
        <tr className={annule ? 'tp-annule' : ''}>
          <td colSpan={5} style={{ ...base, fontSize: 13, padding: '3px 8px' }}>
            <div className="tp-txt">{surlignerConvoi(texteBas)}</div>
          </td>
        </tr>
      )}
    </>
  );
}

// ---------- Bloc DÉFILÉ DU 14 JUILLET (2 colonnes de secouristes + ordre du convoi) ----------

// 1 -> "1er", 2 -> "2eme"…
function rangConvoi(n) {
  return n === 1 ? '1er' : `${n}eme`;
}

function BlocDefile14({ ev, mode, actions }) {
  const annule = ev.statut === 'ANNULE';
  const base = { background: FOND_DEFILE_JUILLET };

  const liste = personnesDefile(ev);

  // Convoi : une ligne par véhicule, dans l'ordre (sinon les véhicules cochés)
  const lignesConvoi = (ev.convoi || '')
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean);
  const convoi = lignesConvoi.length > 0 ? lignesConvoi : ev.vehicules || [];

  // 2 colonnes, remplies ligne par ligne
  let nbLignes = Math.max(2, Math.ceil(liste.length / 2), convoi.length);
  if (ev.nb_places != null) nbLignes = Math.max(nbLignes, Math.ceil(ev.nb_places / 2));
  let grille = decouper(liste, 2).map((l) => completer(l, 2));
  while (grille.length < nbLignes) grille.push(completer([], 2));
  grille = appliquerPlaces(grille, ev.nb_places, 2);

  const texteBas = texteBasDefile(ev);
  const R = nbLignes + (texteBas ? 1 : 0);

  return (
    <>
      {grille.map((ligne, i) => (
        <tr key={i} className={annule ? 'tp-annule' : ''}>
          {i === 0 && (
            <td
              rowSpan={R}
              className="tp-date"
              style={annule ? {} : { ...base, padding: 0, verticalAlign: 'top' }}
            >
              <DateEvenement ev={ev} style="grand" />
              <div className="tp-semaine" style={{ padding: '40px 4px' }}>
                {jourSemaine(ev.date_debut)}
              </div>
            </td>
          )}

          {i === 0 && (
            <td className="tp-manif" style={base}>
              <div style={{ whiteSpace: 'pre-wrap', maxWidth: 190, margin: '0 auto' }}>{ev.titre}</div>
            </td>
          )}
          {i === 0 && (
            <td className="tp-lieu" style={base}>
              {ev.lieu}
            </td>
          )}
          {i === 1 && (
            <td colSpan={2} rowSpan={R - 1} className="tp-sous-titre" style={base}>
              {ev.lieu_precis && <div className="tp-lieu-precis tp-txt">{ev.lieu_precis}</div>}
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-horaires" style={base}>
              <div className="tp-txt">{horairesComplets(ev)}</div>
              {ev.note_horaires && (
                <div className="tp-txt" style={{ color: '#1f6fbf', fontSize: 12, marginTop: 40 }}>
                  {ev.note_horaires}
                </div>
              )}
            </td>
          )}

          {ligne.map((a, j) => (
            <CellulePersonne key={j} a={a} />
          ))}

          {/* Place dans le convoi : "Chef de groupe", puis "Véhicule 2", "Véhicule 3"… */}
          <td style={{ ...base, fontSize: 12, padding: '4px 10px' }}>
            {convoi[i] ? (i === 0 ? 'Chef de groupe' : `Véhicule ${i + 1}`) : ''}
          </td>

          {/* Véhicule + rang : "V.P.S.P. 12   |   3eme" */}
          <td colSpan={2} style={{ ...base, fontSize: 13, padding: '4px 10px', textAlign: 'right' }}>
            {convoi[i] && (
              <span className="tp-txt">
                {convoi[i]}
                {'    |    '}
                <span style={{ display: 'inline-block', minWidth: 42, textAlign: 'left' }}>
                  {rangConvoi(i + 1)}
                </span>
              </span>
            )}
          </td>

          {i === 0 && (
            <td rowSpan={R} className="tp-infos" style={base}>
              <div className="tp-txt" style={{ margin: 0 }}>{ev.infos}</div>
            </td>
          )}
          {i === 0 && <CelluleCase ev={ev} champ="message_rdv" mode={mode} actions={actions} rowSpan={R} />}
          {i === 0 && (
            <CelluleCase ev={ev} champ="convocation_envoyee" mode={mode} actions={actions} rowSpan={R} />
          )}
          {i === 0 && <CelluleDivers ev={ev} mode={mode} actions={actions} rowSpan={R} />}
        </tr>
      ))}

      {texteBas && (
        <tr className={annule ? 'tp-annule' : ''}>
          <td colSpan={5} style={{ ...base, fontSize: 13, padding: '3px 8px' }}>
            <div className="tp-txt">{surlignerConvoi(texteBas)}</div>
          </td>
        </tr>
      )}
    </>
  );
}

// ---------- Bloc MARATHON DE CHEVERNY (équipes, renforts, lignes de fonctions avec véhicule) ----------

// Largeur des cases d'une ligne de fonctions selon leur nombre (4 colonnes au total)
const LARGEURS_FONCTIONS = { 1: [4], 2: [2, 2], 3: [2, 1, 1], 4: [1, 1, 1, 1] };

// Véhicule d'une ligne du bas : rouge si c'est le P.M.A., sinon bleu
function styleVehiculeBas(texte) {
  return {
    color: /p\.?\s*m\.?\s*a/i.test(texte || '') ? '#e00000' : BLEU_VEHICULES_TRAIL,
    fontWeight: 700,
    fontSize: 15,
    padding: '4px 10px',
  };
}

function BlocMarathon({ ev, mode, actions }) {
  const annule = ev.statut === 'ANNULE';
  const vert = { background: FOND_TRAIL, color: '#000000' };

  const toutes = ev.affectations || [];
  const fonctions = toutes.filter((a) => a.fonction);
  const renforts = toutes.filter((a) => a.externe && !a.fonction);
  const membres = toutes.filter((a) => !a.externe && !a.fonction);
  const exterieurs = participantsExterieurs(ev);

  // 1) Équipes de secouristes (4 cases par ligne)
  let lignesEquipes = [];
  for (const [numero, liste] of grouperParEquipe(membres, (a) => a)) {
    const places = numero === 0 ? liste : placerEquipe(liste);
    for (const morceau of decouper(places, 4)) lignesEquipes.push(completer(morceau, 4));
  }
  ajouterExterieurs(lignesEquipes, exterieurs);
  while (lignesEquipes.length < 2) lignesEquipes.push(completer([], 4));
  lignesEquipes = appliquerPlaces(lignesEquipes, ev.nb_places, 4);

  // 2) Renforts (ex : FFSS 89) sur leurs propres lignes
  const lignesRenforts = decouper(renforts, 4).map((l) => completer(l, 4).map((c) => c || 'gris'));

  // 3) Fonctions : même numéro d'équipe = même ligne (4 max), sans numéro = 2 par ligne
  const groupes = new Map();
  const seules = [];
  for (const a of fonctions) {
    if (a.equipe) {
      if (!groupes.has(a.equipe)) groupes.set(a.equipe, []);
      groupes.get(a.equipe).push(a);
    } else {
      seules.push(a);
    }
  }
  const lignesFonctions = [
    ...[...groupes.keys()].sort((x, y) => x - y).flatMap((n) => decouper(groupes.get(n), 4)),
    ...decouper(seules, 2),
  ];

  // Véhicules des lignes du bas : renforts d'abord, puis chaque ligne de fonctions
  const vehiculesBas = (ev.vehicules_bas || '').split('\n').map((t) => t.trim());
  let k = 0;
  const vehiculeRenforts = lignesRenforts.length > 0 ? vehiculesBas[k++] || '' : '';

  const lignes = [
    ...lignesEquipes.map((cellules) => ({ sorte: 'equipe', cellules })),
    ...lignesRenforts.map((cellules, r) => ({ sorte: 'renfort', cellules, premier: r === 0 })),
    ...lignesFonctions.map((cellules) => ({
      sorte: 'fonction',
      cellules,
      vehicule: vehiculesBas[k++] || '',
      fond: couleurFonction(cellules[0].fonction),
    })),
  ];
  if (ev.consignes) lignes.push({ sorte: 'consigne' });

  const R = lignes.length;
  const nbHaut = Math.max(1, Math.min(lignesEquipes.length, R - 1));

  // Comptes sous les horaires
  const nbEquipes = new Set([...membres, ...renforts].filter((a) => a.equipe).map((a) => a.equipe)).size;
  const nbReels = [...membres, ...renforts].filter(estPresent).length + exterieurs.length;
  const comptes = [
    nbEquipes > 0 ? `${nbEquipes} équipe${nbEquipes > 1 ? 's' : ''}` : null,
    ev.nb_prevus != null ? `${ev.nb_prevus} secouristes\nprévus` : null,
    `${nbReels} secouriste${nbReels > 1 ? 's' : ''}\nréel${nbReels > 1 ? 's' : ''}`,
  ].filter(Boolean);

  return (
    <>
      {lignes.map((ligne, i) => (
        <tr key={i} className={annule ? 'tp-annule' : ''}>
          {i === 0 && (
            <td rowSpan={R} className="tp-date">
              <DateEvenement ev={ev} style="simple" />
              <div className="tp-semaine" style={{ marginTop: 40 }}>
                {jourSemaine(ev.date_debut)}
              </div>
            </td>
          )}

          {i === 0 && (
            <td rowSpan={nbHaut} className="tp-manif" style={ev.hors_departement ? { background: FOND_HORS_DEPARTEMENT } : vert}>
              <div className="tp-txt">{ev.titre}</div>
              {ev.note_titre && (
                <div className="tp-txt" style={{ color: '#1f3fff', fontSize: 13 }}>
                  {ev.note_titre}
                </div>
              )}
            </td>
          )}
          {i === 0 && (
            <td rowSpan={nbHaut} className="tp-lieu" style={ev.hors_departement ? { background: FOND_HORS_DEPARTEMENT } : vert}>
              <div className="tp-txt">{ev.lieu}</div>
            </td>
          )}
          {i === nbHaut && (
            <td colSpan={2} rowSpan={R - nbHaut} className="tp-sous-titre">
              <div className="tp-txt moyen">
                {ev.lieu_precis && <div className="tp-lieu-precis">{ev.lieu_precis}</div>}
                {ev.tenue && <div className="tp-tenue">(Tenue : {ev.tenue})</div>}
              </div>
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-horaires">
              <div className="tp-txt">{horairesComplets(ev)}</div>
              <div style={{ marginTop: 60 }}>
                {comptes.map((t, n) => (
                  <div key={n} className="tp-txt" style={{ marginBottom: 16 }}>
                    {t}
                  </div>
                ))}
              </div>
            </td>
          )}

          {/* Secouristes et renforts */}
          {(ligne.sorte === 'equipe' || ligne.sorte === 'renfort') &&
            ligne.cellules.map((a, j) => <CellulePersonne key={j} a={a} />)}

          {/* Fonctions : toute la ligne prend la couleur de la 1re fonction */}
          {ligne.sorte === 'fonction' &&
            ligne.cellules.map((a, j) => (
              <td
                key={j}
                colSpan={LARGEURS_FONCTIONS[ligne.cellules.length][j]}
                className={'tp-fonction' + classePresence(a)}
                style={{ background: ligne.fond }}
              >
                {a.fonction} : <b>{nomExcel(a)}</b>
                <b className="tp-symbole">{SYMBOLES[a.statut_presence] || ''}</b>
              </td>
            ))}

          {ligne.sorte === 'consigne' && (
            <td colSpan={5} className="tp-consigne">
              <div className="tp-txt long">{ev.consignes}</div>
            </td>
          )}

          {/* Colonne VÉHICULES : les véhicules du dispositif, puis un véhicule par ligne du bas */}
          {i === 0 && <CelluleVehiculesColonne ev={ev} rowSpan={lignesEquipes.length} />}
          {ligne.sorte === 'renfort' && ligne.premier && (
            <td
              rowSpan={lignesRenforts.length}
              style={{ background: FOND_RENFORT, color: ORANGE_RENFORT, fontSize: 15, padding: '4px 10px' }}
            >
              <div className="tp-txt">{vehiculeRenforts}</div>
            </td>
          )}
          {ligne.sorte === 'fonction' && (
            <td style={{ ...styleVehiculeBas(ligne.vehicule), background: ligne.fond }}>
              <div className="tp-txt">{ligne.vehicule}</div>
            </td>
          )}

          {/* INFORMATIONS : les lignes qui commencent par "(" sont en rouge */}
          {i === 0 && (
            <td rowSpan={R} className="tp-infos">
              <div style={{ textAlign: 'left' }}>
                {(ev.infos || '').split('\n').map((l, n) => (
                  <div
                    key={n}
                    className="tp-txt"
                    style={{
                      color: l.trim().startsWith('(') ? '#e00000' : undefined,
                      marginBottom: 14,
                    }}
                  >
                    {l || ' '}
                  </div>
                ))}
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

// ---------- Bloc d'un événement "classique" (DPS, formation, astreinte, réunion, trail…) ----------

function BlocEvenement({ ev, mode, actions }) {
  const type = infoType(ev.type);
  // Jury d'examen = même affichage que Mission préfecture
  const estPrefecture = ev.type === 'PREFECTURE' || ev.type === 'JURY';
  const estForm = ev.type === 'FORMATION';
  const estAstreinte = ev.type === 'ASTREINTE';
  // Défilé = même affichage que Cérémonie
  const estCeremonie = ev.type === 'CEREMONIE' || ev.type === 'DEFILE';
  // Trail des Châteaux = DPS avec des circuits en couleur
  const estTrail = ev.type === 'TRAIL_CHATEAUX';
  const circuits = estTrail ? ev.circuits || [] : [];
  const annule = ev.statut === 'ANNULE';

  // Couleur de la majorité des cases selon le type
  const FONDS_CASES = {
    FORMATION: FOND_FORMATION,
    REUNION: FOND_REUNION,
    EVENEMENT_ASSO: FOND_ASSOCIATIF,
    PREPARATION_DPS: FOND_PREPARATION,
    CEREMONIE: FOND_CEREMONIE,
    DEFILE: FOND_CEREMONIE,
  };
  const fondCases = FONDS_CASES[ev.type] || null;
  const styleCases = fondCases ? { background: fondCases } : {};

  let fondManif = type.fond;
  let texteManif = type.texte;
  if (estPrefecture) {
    fondManif = FOND_PREFECTURE;
    texteManif = '#000000';
  }
  if (estAstreinte) {
    fondManif = FOND_ASTREINTE;
    texteManif = '#000000';
  }
  if (estTrail) {
    fondManif = FOND_TRAIL;
    texteManif = '#000000';
  }
  if (fondCases && !estForm) {
    // Réunion, évènement associatif, préparation DPS, cérémonie, défilé : nom et lieu de la même couleur
    fondManif = fondCases;
    texteManif = '#000000';
  }
  if (ev.hors_departement) {
    fondManif = FOND_HORS_DEPARTEMENT;
    texteManif = '#000000';
  }

  // Style de la date
  let styleDate = 'simple';
  if (estPrefecture || estAstreinte) styleDate = 'drapeau';
  if (estCeremonie) styleDate = 'grand';

  // Astreinte : bandeau violet foncé sous le nom (texte = champ "Lieu précis")
  const styleSousTitre = estAstreinte
    ? { background: FOND_BANDEAU_ASTREINTE, color: '#ffffff' }
    : styleCases;

  // Couleur des cases au-delà des places et de la bande des consignes
  const couleurHorsPlaces = estPrefecture ? FOND_PREFECTURE : null;

  // Bande des consignes : turquoise (préfecture), gris clair texte noir (cérémonie), sinon jaune / rouge
  let styleConsigne = {};
  if (couleurHorsPlaces) styleConsigne = { background: couleurHorsPlaces };
  if (estCeremonie) styleConsigne = { background: FOND_CEREMONIE, color: '#000000' };

  const toutes = ev.affectations || [];

  // Formation : les formateurs vont dans INFORMATIONS, pas dans les cases
  const formateurs = estForm ? toutes.filter(estFormateur) : [];
  const affs = estForm ? toutes.filter((a) => !estFormateur(a)) : toutes;

  // Lignes d'équipes (4 cases par ligne)
  const pourEquipes = affs.filter((a) => a.equipe || !a.fonction);
  let lignesEquipes = [];
  for (const [numero, liste] of grouperParEquipe(pourEquipes, (a) => a)) {
    const places = numero === 0 ? liste : placerEquipe(liste);
    for (const morceau of decouper(places, 4)) lignesEquipes.push(completer(morceau, 4));
  }

  // Participants extérieurs : à la suite, une case chacun
  ajouterExterieurs(lignesEquipes, participantsExterieurs(ev));

  const morceauxFonctions = decouper(affs.filter((a) => a.fonction && !a.equipe), 2);

  // Au moins 2 lignes en tout (1 si la bande des consignes est présente, toujours 2 pour le trail)
  const minimum = ev.consignes && !estTrail ? 1 : 2;
  while (lignesEquipes.length + morceauxFonctions.length < minimum) {
    lignesEquipes.push(completer([], 4));
  }
  lignesEquipes = appliquerPlaces(lignesEquipes, ev.nb_places, 4);

  const lignes = lignesEquipes.map((cellules) => ({ sorte: 'equipe', cellules }));
  for (const morceau of morceauxFonctions) lignes.push({ sorte: 'fonction', cellules: morceau });
  if (ev.consignes) lignes.push({ sorte: 'consigne' });

  const R = lignes.length;
  const classeLigne = annule ? 'tp-annule' : '';

  // Hauteur de la case du nom / lieu :
  // 1 ligne en général, toutes les lignes des équipes pour le trail (grande case verte)
  const nbHaut = estTrail ? Math.max(1, Math.min(lignesEquipes.length, R - 1)) : 1;

  // Texte des horaires (+ nombre de formateurs pour une formation)
  let horaires = horairesComplets(ev);
  if (estForm && formateurs.length > 0) {
    horaires += `\n${formateurs.length} Formateur${formateurs.length > 1 ? 's' : ''}`;
  }

  // Texte des informations (+ "Formateur(s) : …" pour une formation)
  let infos = ev.infos || '';
  if (estForm && formateurs.length > 0) {
    const ligneFormateurs = `Formateur(s) : ${formateurs.map(nomExcel).join(' - ')}`;
    infos = infos ? `${ligneFormateurs}\n${infos}` : ligneFormateurs;
  }

  // Cérémonie : le grand drapeau colle aux bords de la case
  const styleCaseDate = annule
    ? {}
    : { ...styleCases, ...(estCeremonie ? { padding: 0, verticalAlign: 'top' } : {}) };

  return (
    <>
      {lignes.map((ligne, i) => (
        <tr key={i} className={classeLigne}>
          {i === 0 && (
            <td rowSpan={R} className="tp-date" style={styleCaseDate}>
              <DateEvenement ev={ev} style={styleDate} />
              <div className="tp-semaine" style={estCeremonie ? { padding: '6px 4px' } : {}}>
                {jourSemaine(ev.date_debut)}
              </div>
              {ev.date_fin && (
                <div className="tp-au">
                  au {jourSemaine(ev.date_fin)} {dateCourte(ev.date_fin)}
                </div>
              )}
            </td>
          )}

          {i === 0 && (
            <td rowSpan={nbHaut} className="tp-manif" style={{ background: fondManif, color: texteManif }}>
              <div className="tp-txt court">
                {ev.titre}
                {estPrefecture && (
                  <>
                    {'  '}
                    <MotPrefecture />
                  </>
                )}
              </div>
              {estTrail && ev.note_titre && (
                <div className="tp-txt" style={{ color: '#1f3fff', fontSize: 13 }}>
                  {ev.note_titre}
                </div>
              )}
            </td>
          )}
          {i === 0 && (
            <td rowSpan={nbHaut} className="tp-lieu" style={{ background: fondManif, color: texteManif }}>
              {estTrail ? <div className="tp-txt">{ev.lieu}</div> : ev.lieu}
            </td>
          )}
          {i === nbHaut && (
            <td colSpan={2} rowSpan={R - nbHaut} className="tp-sous-titre" style={styleSousTitre}>
              <div className="tp-txt moyen">
                {ev.lieu_precis &&
                  (estAstreinte ? (
                    <div style={{ fontWeight: 700, fontStyle: 'italic' }}>{ev.lieu_precis}</div>
                  ) : (
                    <div className="tp-lieu-precis">{ev.lieu_precis}</div>
                  ))}

                {/* Trail : départs de chaque circuit, soulignés et en couleur */}
                {circuits.map(
                  (c, k) =>
                    c.depart && (
                      <div
                        key={k}
                        style={{
                          color: couleurCircuit(k),
                          textDecoration: 'underline',
                          fontStyle: 'italic',
                          marginTop: k === 0 ? 14 : 2,
                        }}
                      >
                        {c.depart}
                      </div>
                    )
                )}

                {ev.tenue && <div className="tp-tenue">(Tenue : {ev.tenue})</div>}
              </div>
            </td>
          )}

          {i === 0 && (
            <td rowSpan={R} className="tp-horaires" style={estTrail ? { padding: 0 } : styleCases}>
              {estTrail && circuits.length > 0 ? (
                <HorairesCircuits circuits={circuits} />
              ) : (
                <div className="tp-txt">{horaires}</div>
              )}
            </td>
          )}

          {ligne.sorte === 'equipe' &&
            ligne.cellules.map((a, j) => (
              <CellulePersonne key={j} a={a} couleurHorsPlaces={couleurHorsPlaces} />
            ))}

          {ligne.sorte === 'fonction' &&
            ligne.cellules.map((a, j) => (
              <CelluleFonction key={j} a={a} colSpan={ligne.cellules.length === 1 ? 4 : 2} />
            ))}

          {ligne.sorte === 'consigne' && (
            <td colSpan={4} className="tp-consigne" style={styleConsigne}>
              <div className="tp-txt long">{ev.consignes}</div>
            </td>
          )}

          {i === 0 &&
            (estTrail ? (
              <CelluleVehiculesColonne ev={ev} rowSpan={R} />
            ) : (
              <CelluleVehicules ev={ev} rowSpan={R} fond={fondCases} afficherAucun={estCeremonie} />
            ))}
          {i === 0 && (
            <td rowSpan={R} className="tp-infos" style={styleCases}>
              {estTrail ? (
                <InfosCircuits circuits={circuits} infos={infos} />
              ) : (
                <div className="tp-txt moyen" style={{ margin: 0 }}>{infos}</div>
              )}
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

// ---------- Bloc d'une formation continue (bande grise + participants cyan) ----------

function datesFormation(ev) {
  if (!ev.date_fin) {
    const [aaaa, mm, jj] = ev.date_debut.split('-');
    return `${jourSemaine(ev.date_debut)}\n\n${jj} ${mm} ${aaaa}`;
  }
  return `Du ${jourSemaine(ev.date_debut)} ${dateCourte(ev.date_debut)}\nau ${jourSemaine(ev.date_fin)} ${dateCourte(ev.date_fin)}`;
}

// Horaires écrits à la verticale : "Matin / 08h30 à 12h00" et "Après-midi / 13h30 à 17h00"
function horairesVerticaux(ev) {
  const h1 = horairesTexte(ev);
  const h2 = horairesTexte({ heure_debut: ev.heure_debut_2, heure_fin: ev.heure_fin_2 });
  if (!h2) return h1;
  return `Matin\n${h1}\nAprès-midi\n${h2}`;
}

function BlocFormation({ ev, mode, actions }) {
  const estFcFormateur = ev.fc_type === 'FORMATEUR';
  const affs = ev.affectations || [];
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

  // FC PSE : (1) / (2) — FC Formateur : (FPSC) / (FPSE) / (FF)
  const niveau = (a) => {
    if (!estFcFormateur) {
      if (a.role === 'PSE1') return '1';
      if (a.role === 'PSE2' || a.role === 'CH_EQ') return '2';
    }
    return infoRole(a.role).court;
  };

  const intitule = estFcFormateur ? 'FPSC / FPSE / FF' : 'PSE1/PSE2';

  // Lieu à la verticale : "1 rue Dupré" puis "41000 - BLOIS VIENNE"
  const lieuVertical = [ev.lieu_precis, ev.lieu].filter(Boolean).join('\n');

  return (
    <>
      <tr className="tp-entete-formation">
        <th>LIEU</th>
        <th>HORAIRES</th>
        <th>DATES</th>
        <th colSpan={5}>
          PARTICIPANTS &nbsp;&nbsp;&nbsp; FC &nbsp;&nbsp;&nbsp; {intitule}
        </th>
        <th>VEHICULE(S)</th>
        <th>FORMATEUR(S)</th>
        <th colSpan={2}></th>
        <th>DIVERS</th>
      </tr>

      {lignes.map((ligne, i) => (
        <tr key={i} className={classeLigne}>
          {i === 0 && (
            <td
              rowSpan={R}
              className="tp-f-lieu"
              style={ev.hors_departement ? { background: FOND_HORS_DEPARTEMENT } : {}}
            >
              <div className="tp-vertical">{lieuVertical}</div>
            </td>
          )}
          {i === 0 && (
            <td rowSpan={R} className="tp-horaires">
              <div className="tp-vertical">{horairesVerticaux(ev)}</div>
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
              const n = niveau(c.a);
              return (
                <td key={j} className={'tp-participant' + classePresence(c.a)}>
                  {c.a.externe && <span className="tp-ext">ext</span>}
                  {nomExcel(c.a)} {n && <small>({n})</small>}
                  <b className="tp-symbole">{SYMBOLES[c.a.statut_presence] || ''}</b>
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
                {stagiaires.length > 0 && (
                  <div className="tp-f-legende">
                    {estFcFormateur
                      ? 'FPSC = Formateur PSC - FPSE = Formateur PSE - FF = Formateur de formateurs'
                      : '(1) = PSE1 - (2) = PSE2'}
                  </div>
                )}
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

// ---------- Choix du bloc selon le type ----------

function BlocSelonType({ ev, mode, actions }) {
  if (ev.type === 'FORMATION_CONTINUE') return <BlocFormation ev={ev} mode={mode} actions={actions} />;
  if (ev.type === 'ASSEMBLEE_GENERALE') return <BlocAssemblee ev={ev} mode={mode} actions={actions} />;
  if (ev.type === 'GALETTE') return <BlocGalette ev={ev} mode={mode} actions={actions} />;
  if (ev.type === 'DEFILE_13') return <BlocDefile13 ev={ev} mode={mode} actions={actions} />;
  if (ev.type === 'DEFILE_14') return <BlocDefile14 ev={ev} mode={mode} actions={actions} />;
  if (ev.type === 'MARATHON_CHEVERNY') return <BlocMarathon ev={ev} mode={mode} actions={actions} />;
  return <BlocEvenement ev={ev} mode={mode} actions={actions} />;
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
                <BlocSelonType ev={ev} mode={mode} actions={actions} />
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
