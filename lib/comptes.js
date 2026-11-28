// Rôles des comptes (planning aujourd'hui, formations et simulateur après la fusion)
export const ROLES_COMPTE = [
  { code: 'RESPONSABLE', nom: 'Responsable planning', couleur: '#2e9e44' },
  { code: 'FORMATEUR', nom: 'Formateur', couleur: '#e0a800' },
  { code: 'ANIMATEUR', nom: 'Animateur simulateur', couleur: '#3a86ff' },
  { code: 'ADMIN', nom: 'Administrateur', couleur: '#d62828' },
];

export const CODES_ROLES = ROLES_COMPTE.map((r) => r.code);

export function infoRoleCompte(code) {
  return ROLES_COMPTE.find((r) => r.code === code) || { code, nom: code, couleur: '#888888' };
}

// Rôles qui donnent accès à l'espace responsables du planning
export function accesPlanning(roles) {
  return (roles || []).some((r) => r === 'RESPONSABLE' || r === 'ADMIN');
}

export function estAdmin(roles) {
  return (roles || []).includes('ADMIN');
}

// Mot de passe provisoire lisible (sans 0/O ni 1/l pour éviter les confusions)
export function motDePasseProvisoire() {
  const lettres = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let mdp = '';
  for (let i = 0; i < 10; i++) mdp += lettres[Math.floor(Math.random() * lettres.length)];
  return mdp;
}
