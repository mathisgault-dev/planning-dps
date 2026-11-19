// Rôles possibles sur un événement
export const ROLES = [
  { code: 'CH_EQ', nom: "Chef d'équipe", court: 'Ch Éq' },
  { code: 'PSE2', nom: 'PSE2', court: 'PSE2' },
  { code: 'PSE1', nom: 'PSE1', court: 'PSE1' },
  { code: 'INF', nom: 'Infirmier', court: 'Inf' },
  { code: 'MEDECIN', nom: 'Médecin', court: 'Dr' },
  { code: 'CONDU', nom: 'Conducteur', court: 'Condu' },
  { code: 'FORMATEUR', nom: 'Formateur (encadrant)', court: 'Form' },
  { code: 'FPSC', nom: 'Formateur PSC (FPSC)', court: 'FPSC' },
  { code: 'FPSE', nom: 'Formateur PSE (FPSE)', court: 'FPSE' },
  { code: 'FF', nom: 'Formateur de formateurs (FF)', court: 'FF' },
  { code: 'PRESIDENT', nom: 'Président (réunion)', court: 'Président' },
  { code: 'ROD', nom: 'ROD (réunion)', court: 'ROD' },
  { code: 'RODA', nom: 'RODA (réunion)', court: 'RODA' },
  { code: 'STAG', nom: 'Stagiaire', court: 'Stag' },
  { code: 'AUTRE', nom: 'Autre', court: '' },
];

// Statuts de présence (même légende que le Sheet)
export const STATUTS_PRESENCE = [
  { code: 'INSCRIT', nom: 'Inscrit', symbole: '' },
  { code: 'EN_ATTENTE', nom: 'En attente (?)', symbole: ' ?' },
  { code: 'EXCUSE', nom: 'Excusé (*)', symbole: ' *' },
  { code: 'ABSENT', nom: 'Absent (€)', symbole: ' €' },
];

// Suggestions de fonctions de dispositif
export const FONCTIONS = [
  'Resp. Dispositif',
  'Resp. Adj. Dispositif',
  'Chef de poste',
  'Chef P.M.A.',
  'Resp. P.M.A.',
  'Secrétaire P.M.A.',
  'Conducteur Médecin',
  'Secrétariat',
  'Formateur',
  'Aide formateur',
  'Jury d\'examen',
];

export function infoRole(code) {
  return ROLES.find((r) => r.code === code) || ROLES[ROLES.length - 1];
}

export function infoPresence(code) {
  return STATUTS_PRESENCE.find((s) => s.code === code) || STATUTS_PRESENCE[0];
}

// Rôle proposé quand on ajoute un membre, selon sa qualification
export function roleParDefaut(membre) {
  const correspondance = {
    CH_EQ: 'CH_EQ',
    PSE2: 'PSE2',
    PSE1: 'PSE1',
    INF: 'INF',
    MEDECIN: 'MEDECIN',
    STAGIAIRE: 'STAG',
  };
  return correspondance[membre.qualification] || 'AUTRE';
}

// "Mathis", "GUERIN" -> "Mathis G."
export function nomCourt(membre) {
  if (!membre) return '?';
  return `${membre.prenom} ${(membre.nom || '').charAt(0).toUpperCase()}.`;
}

const ORDRE_ROLES = ROLES.map((r) => r.code);

// Regroupe les inscriptions par numéro d'équipe (0 = hors équipe, affiché en dernier)
export function grouperParEquipe(liste, getMembre) {
  const groupes = new Map();
  for (const a of liste) {
    const cle = a.equipe || 0;
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(a);
  }
  for (const membres of groupes.values()) {
    membres.sort((x, y) => {
      const r = ORDRE_ROLES.indexOf(x.role) - ORDRE_ROLES.indexOf(y.role);
      if (r !== 0) return r;
      return nomCourt(getMembre(x)).localeCompare(nomCourt(getMembre(y)));
    });
  }
  return [...groupes.entries()].sort((a, b) => {
    if (a[0] === 0) return 1;
    if (b[0] === 0) return -1;
    return a[0] - b[0];
  });
}

/*
  Règles FFSS 41 :
  - Équipe (4 et +) : 1 chef d'équipe + 2 PSE2 + 1 PSE1, ou 1 chef + 3 PSE2
  - Binôme (2) : 1 PSE1 + 1 PSE2, ou 2 PSE2
  - 1 seul mineur par équipe
  On ne compte que les "Inscrit" et "En attente" (pas les excusés / absents).
  liste = [{ role, statut_presence, mineur }]
*/
export function verifierEquipe(liste) {
  const actifs = liste.filter(
    (a) => a.statut_presence === 'INSCRIT' || a.statut_presence === 'EN_ATTENTE'
  );
  const chefs = actifs.filter((a) => a.role === 'CH_EQ').length;
  const pse2 = actifs.filter((a) => a.role === 'PSE2').length;
  const pse1 = actifs.filter((a) => a.role === 'PSE1').length;
  const mineurs = actifs.filter((a) => a.mineur).length;
  const n = chefs + pse2 + pse1;

  const problemes = [];
  let nom;

  if (n >= 4) {
    nom = 'Équipe';
    if (chefs < 1) {
      problemes.push("pas de chef d'équipe");
    } else {
      const niveauPse2 = pse2 + (chefs - 1); // un chef en plus compte comme un PSE2
      if (niveauPse2 < 2 || niveauPse2 + pse1 < 3) {
        problemes.push('il faut 2 PSE2 + 1 PSE1 (ou 3 PSE2) avec le chef');
      }
    }
  } else if (n === 3) {
    nom = 'Trinôme';
    if (pse2 + chefs < 1) problemes.push('au moins 1 PSE2');
  } else if (n === 2) {
    nom = 'Binôme';
    if (pse2 + chefs < 1) problemes.push('binôme = 1 PSE1 + 1 PSE2, ou 2 PSE2');
  } else {
    nom = n === 1 ? 'Seul' : 'Vide';
    problemes.push(n === 1 ? 'une seule personne' : 'aucun secouriste');
  }

  if (mineurs > 1) problemes.push(`${mineurs} mineurs (1 maximum)`);

  return { nom, ok: problemes.length === 0, problemes, n };
}
