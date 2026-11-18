// Qualifications possibles (doivent correspondre à la base de données)
export const QUALIFICATIONS = [
  { code: 'PSC', nom: 'PSC', couleur: '#6c757d' },
  { code: 'PSE1', nom: 'PSE1', couleur: '#2e9e44' },
  { code: 'PSE2', nom: 'PSE2', couleur: '#d62828' },
  { code: 'CH_EQ', nom: "Chef d'équipe", couleur: '#0b3d91' },
  { code: 'INF', nom: 'Infirmier', couleur: '#8e44ad' },
  { code: 'MEDECIN', nom: 'Médecin', couleur: '#5a189a' },
  { code: 'STAGIAIRE', nom: 'Stagiaire', couleur: '#f4a100' },
];

export function infoQualification(code) {
  return QUALIFICATIONS.find((q) => q.code === code) || { code, nom: code, couleur: '#999' };
}

// "06 12.34-56 78" ou "+33 6 12 34 56 78"  ->  "0612345678"
export function normaliserTelephone(texte) {
  let n = (texte || '').replace(/[^0-9+]/g, '');
  if (n.startsWith('+33')) n = '0' + n.slice(3);
  if (n.startsWith('0033')) n = '0' + n.slice(4);
  return n;
}

// "0612345678"  ->  "06 12 34 56 78"
export function formaterTelephone(numero) {
  return (numero || '').replace(/(\d{2})(?=\d)/g, '$1 ');
}

export function telephoneValide(numero) {
  return /^0[1-9][0-9]{8}$/.test(numero);
}
