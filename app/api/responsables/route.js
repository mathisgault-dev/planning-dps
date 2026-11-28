import { NextResponse } from 'next/server';
import { supabaseServeur } from '../../../lib/supabase';
import { CODES_ROLES } from '../../../lib/comptes';

export const dynamic = 'force-dynamic';

function erreur(message, statut = 400) {
  return NextResponse.json({ erreur: message }, { status: statut });
}

// Vérifie que la demande vient d'un administrateur connecté
async function administrateur(request, supabase) {
  const jeton = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
  if (!jeton) return null;

  const { data, error } = await supabase.auth.getUser(jeton);
  if (error || !data.user) return null;

  const { data: compte } = await supabase
    .from('planning_responsables')
    .select('user_id, roles')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (!compte || !(compte.roles || []).includes('ADMIN')) return null;
  return data.user;
}

// Ne garde que les rôles connus, au moins un
function nettoyerRoles(roles) {
  const propres = (Array.isArray(roles) ? roles : []).filter((r) => CODES_ROLES.includes(r));
  return [...new Set(propres)];
}

// ----- Liste des comptes -----
export async function GET(request) {
  const supabase = supabaseServeur();
  const admin = await administrateur(request, supabase);
  if (!admin) return erreur('Réservé aux administrateurs.', 403);

  const { data, error } = await supabase
    .from('planning_responsables')
    .select('user_id, prenom, nom, email, roles, created_at')
    .order('nom', { nullsFirst: false })
    .order('prenom');

  if (error) return erreur(error.message, 500);
  return NextResponse.json({ moi: admin.id, responsables: data || [] });
}

// ----- Création d'un compte -----
export async function POST(request) {
  const supabase = supabaseServeur();
  const admin = await administrateur(request, supabase);
  if (!admin) return erreur('Réservé aux administrateurs.', 403);

  const corps = await request.json().catch(() => ({}));
  const email = (corps.email || '').trim().toLowerCase();
  const prenom = (corps.prenom || '').trim();
  const nom = (corps.nom || '').trim();
  const motdepasse = corps.motdepasse || '';
  const roles = nettoyerRoles(corps.roles);

  if (!email || !prenom || !nom) return erreur('Prénom, nom et email sont obligatoires.');
  if (motdepasse.length < 8) return erreur('Le mot de passe doit faire au moins 8 caractères.');
  if (roles.length === 0) return erreur('Choisis au moins un rôle.');

  const { data: cree, error: errCreation } = await supabase.auth.admin.createUser({
    email,
    password: motdepasse,
    email_confirm: true,
    user_metadata: { prenom, nom },
  });

  if (errCreation) {
    if (/already|registered|exists/i.test(errCreation.message)) {
      return erreur('Un compte existe déjà avec cet email.');
    }
    return erreur(errCreation.message, 500);
  }

  const { error: errAjout } = await supabase.from('planning_responsables').insert({
    user_id: cree.user.id,
    prenom,
    nom,
    email,
    roles,
  });

  if (errAjout) {
    // On annule la création du compte pour ne rien laisser à moitié fait
    await supabase.auth.admin.deleteUser(cree.user.id);
    return erreur(errAjout.message, 500);
  }

  return NextResponse.json({ ok: true });
}

// ----- Modification (nom, rôles, nouveau mot de passe) -----
export async function PATCH(request) {
  const supabase = supabaseServeur();
  const admin = await administrateur(request, supabase);
  if (!admin) return erreur('Réservé aux administrateurs.', 403);

  const corps = await request.json().catch(() => ({}));
  const userId = corps.user_id;
  const roles = nettoyerRoles(corps.roles);
  if (!userId) return erreur('Compte introuvable.');
  if (roles.length === 0) return erreur('Choisis au moins un rôle.');
  if (userId === admin.id && !roles.includes('ADMIN')) {
    return erreur("Tu ne peux pas retirer ton propre rôle d'administrateur.");
  }

  const { error } = await supabase
    .from('planning_responsables')
    .update({ prenom: (corps.prenom || '').trim(), nom: (corps.nom || '').trim(), roles })
    .eq('user_id', userId);
  if (error) return erreur(error.message, 500);

  if (corps.motdepasse) {
    if (corps.motdepasse.length < 8) return erreur('Le mot de passe doit faire au moins 8 caractères.');
    const { error: errMdp } = await supabase.auth.admin.updateUserById(userId, {
      password: corps.motdepasse,
    });
    if (errMdp) return erreur(errMdp.message, 500);
  }

  return NextResponse.json({ ok: true });
}

// ----- Suppression d'un compte -----
export async function DELETE(request) {
  const supabase = supabaseServeur();
  const admin = await administrateur(request, supabase);
  if (!admin) return erreur('Réservé aux administrateurs.', 403);

  const corps = await request.json().catch(() => ({}));
  const userId = corps.user_id;
  if (!userId) return erreur('Compte introuvable.');
  if (userId === admin.id) return erreur('Tu ne peux pas supprimer ton propre compte.');

  const { error } = await supabase.from('planning_responsables').delete().eq('user_id', userId);
  if (error) return erreur(error.message, 500);

  await supabase.auth.admin.deleteUser(userId);
  return NextResponse.json({ ok: true });
}
