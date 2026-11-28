// couleur = badges / fond + texte = case "Manifestation" comme dans le Sheet
export const TYPES_EVENEMENT = [
  { code: 'DPS', nom: 'DPS', couleur: '#2e9e44', fond: '#92d050', texte: '#000000' },
  { code: 'PREFECTURE', nom: 'Mission préfecture', couleur: '#e07b54', fond: '#f8cbad', texte: '#000000' },
  { code: 'FORMATION', nom: 'Formation', couleur: '#e0a800', fond: '#ffff00', texte: '#000000' },
  { code: 'FORMATION_CONTINUE', nom: 'Formation continue', couleur: '#c9a800', fond: '#ffff99', texte: '#000000' },
  { code: 'ASTREINTE', nom: 'Astreinte', couleur: '#d62828', fond: '#ff0000', texte: '#ffffff' },
  { code: 'REUNION', nom: 'Réunion', couleur: '#6a9a3a', fond: '#d8e4bc', texte: '#000000' },
  { code: 'JURY', nom: 'Jury d\'examen', couleur: '#00a6c7', fond: '#4bc8e8', texte: '#000000' },
  { code: 'EVENEMENT_ASSO', nom: 'Évènement associatif', couleur: '#7b5ea7', fond: '#ccc0da', texte: '#000000' },
  { code: 'PREPARATION_DPS', nom: 'Préparation DPS', couleur: '#d98b5f', fond: '#fce4d6', texte: '#000000' },
  { code: 'CEREMONIE', nom: 'Cérémonie', couleur: '#2f75b5', fond: '#9bc2e6', texte: '#000000' },
  { code: 'DEFILE', nom: 'Défilé', couleur: '#5b8fd1', fond: '#c5d9f1', texte: '#000000' },
  // ----- Évènements spéciaux -----
  { code: 'ASSEMBLEE_GENERALE', nom: 'Assemblée générale', couleur: '#0022ee', fond: '#fff2cc', texte: '#0000cc' },
  { code: 'GALETTE', nom: 'Galette + vœux du président', couleur: '#70ad47', fond: '#e2efda', texte: '#000000' },
  { code: 'DEFILE_13', nom: 'Défilé du 13 juillet', couleur: '#4472c4', fond: '#c5d9f1', texte: '#000000' },
  { code: 'DEFILE_14', nom: 'Défilé du 14 juillet', couleur: '#4472c4', fond: '#c5d9f1', texte: '#000000' },
  { code: 'TRAIL_CHATEAUX', nom: 'Trail des Châteaux', couleur: '#548235', fond: '#a9d18e', texte: '#000000' },
  { code: 'MARATHON_CHEVERNY', nom: 'Marathon de Cheverny', couleur: '#548235', fond: '#a9d18e', texte: '#000000' },
];

// Couleurs des circuits (Trail des Châteaux), dans l'ordre : bleu, rouge, vert, violet…
export const COULEURS_CIRCUITS = ['#1f3fff', '#ff0000', '#2e9e44', '#9933ff', '#ff6600', '#0099aa'];

export function couleurCircuit(index) {
  return COULEURS_CIRCUITS[index % COULEURS_CIRCUITS.length];
}

// Types affichés avec le bloc gris "Participants / Formateurs"
export const TYPES_FORMATION = ['FORMATION', 'FORMATION_CONTINUE'];

export function estFormation(ev) {
  return TYPES_FORMATION.includes(ev.type);
}

export const STATUTS = [
  { code: 'CONFIRME', nom: 'Confirmé', couleur: '#2e9e44' },
  { code: 'EN_ATTENTE', nom: 'En attente', couleur: '#f4a100' },
  { code: 'REPORTE', nom: 'Reporté', couleur: '#3a86ff' },
  { code: 'ANNULE', nom: 'Annulé', couleur: '#d62828' },
];

export const MOIS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

export function infoType(code) {
  return TYPES_EVENEMENT.find((t) => t.code === code) || TYPES_EVENEMENT[0];
}

export function infoStatut(code) {
  return STATUTS.find((s) => s.code === code) || STATUTS[1];
}

// (2027, 0, 5) -> "2027-01-05"   (mois de 0 à 11)
export function dateIso(annee, mois, jour) {
  return `${annee}-${String(mois + 1).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
}

export function dernierJourDuMois(annee, mois) {
  return new Date(annee, mois + 1, 0).getDate();
}

function versDate(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j);
}

// "2027-01-24" -> "Samedi"
export function jourSemaine(iso) {
  const t = versDate(iso).toLocaleDateString('fr-FR', { weekday: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "2027-01-24" -> "24/01"
export function dateCourte(iso) {
  const [, m, j] = iso.split('-');
  return `${j}/${m}`;
}

// "18:00:00" -> "18h00"
export function heure(h) {
  if (!h) return '';
  const [hh, mm] = h.split(':');
  return `${hh}h${mm}`;
}

export function horairesTexte(ev) {
  if (ev.heure_debut && ev.heure_fin) return `${heure(ev.heure_debut)} à ${heure(ev.heure_fin)}`;
  if (ev.heure_debut) return `À partir de ${heure(ev.heure_debut)}`;
  if (ev.heure_fin) return `Jusqu'à ${heure(ev.heure_fin)}`;
  return '';
}

// "Samedi 24/01"  ou  "Du Mardi 24/11 au Vendredi 27/11"
export function periodeTexte(ev) {
  if (!ev.date_fin || ev.date_fin === ev.date_debut) {
    return `${jourSemaine(ev.date_debut)} ${dateCourte(ev.date_debut)}`;
  }
  return `Du ${jourSemaine(ev.date_debut)} ${dateCourte(ev.date_debut)} au ${jourSemaine(ev.date_fin)} ${dateCourte(ev.date_fin)}`;
}
