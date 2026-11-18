import { NextResponse } from 'next/server';
import { supabaseServeur } from '../../../lib/supabase';
import { normaliserTelephone, telephoneValide } from '../../../lib/constantes';
import { creerJeton, NOM_COOKIE, DUREE_JOURS } from '../../../lib/session';

async function refus(message) {
  // petite pause pour freiner ceux qui essaieraient des codes au hasard
  await new Promise((r) => setTimeout(r, 800));
  return NextResponse.json({ erreur: message }, { status: 401 });
}

export async function POST(request) {
  let corps = {};
  try {
    corps = await request.json();
  } catch {}

  const code = (corps.code || '').trim();
  const telephone = normaliserTelephone(corps.telephone);

  if (!code || !telephoneValide(telephone)) {
    return refus('Code ou numéro incorrect.');
  }

  const supabase = supabaseServeur();

  const { data: parametre } = await supabase
    .from('planning_parametres')
    .select('valeur')
    .eq('cle', 'code_acces')
    .maybeSingle();

  if (!parametre || parametre.valeur !== code) {
    return refus('Code ou numéro incorrect.');
  }

  const { data: membre } = await supabase
    .from('planning_membres')
    .select('id, prenom, bloque')
    .eq('telephone', telephone)
    .maybeSingle();

  if (!membre) {
    return refus("Ce numéro n'est pas enregistré. Contacte un responsable.");
  }
  if (membre.bloque) {
    return refus('Ton accès est bloqué. Contacte un responsable.');
  }

  const reponse = NextResponse.json({ ok: true, prenom: membre.prenom });
  reponse.cookies.set(NOM_COOKIE, creerJeton(membre.id, code), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: DUREE_JOURS * 24 * 3600,
  });
  return reponse;
}
