import crypto from 'crypto';

export const NOM_COOKIE = 'planning_session';
export const DUREE_JOURS = 90;

// Signature avec la clé secrète (personne ne peut fabriquer un faux jeton)
function signer(texte) {
  return crypto
    .createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY)
    .update(texte)
    .digest('base64url');
}

// Empreinte du code : si le code change, les anciens jetons ne marchent plus
export function empreinteCode(code) {
  return crypto.createHash('sha256').update(code).digest('base64url').slice(0, 16);
}

export function creerJeton(membreId, code) {
  const contenu = Buffer.from(
    JSON.stringify({
      m: membreId,
      c: empreinteCode(code),
      e: Date.now() + DUREE_JOURS * 24 * 3600 * 1000,
    })
  ).toString('base64url');
  return contenu + '.' + signer(contenu);
}

export function lireJeton(jeton) {
  if (!jeton) return null;
  const [contenu, signature] = jeton.split('.');
  if (!contenu || !signature) return null;

  const attendu = signer(contenu);
  if (
    signature.length !== attendu.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(attendu))
  ) {
    return null;
  }

  try {
    const donnees = JSON.parse(Buffer.from(contenu, 'base64url').toString());
    if (donnees.e < Date.now()) return null;
    return donnees;
  } catch {
    return null;
  }
}

// Renvoie le membre connecté, ou null (jeton invalide, membre bloqué, code changé…)
export async function membreConnecte(request, supabase) {
  const donnees = lireJeton(request.cookies.get(NOM_COOKIE)?.value);
  if (!donnees) return null;

  const [{ data: parametre }, { data: membre }] = await Promise.all([
    supabase.from('planning_parametres').select('valeur').eq('cle', 'code_acces').maybeSingle(),
    supabase
      .from('planning_membres')
      .select('id, prenom, nom, qualification, bloque')
      .eq('id', donnees.m)
      .maybeSingle(),
  ]);

  if (!membre || membre.bloque) return null;
  if (!parametre || empreinteCode(parametre.valeur) !== donnees.c) return null;
  return membre;
}
