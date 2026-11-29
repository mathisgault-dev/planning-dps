import { supabaseServeur } from '../../../lib/supabase';

export const dynamic = 'force-dynamic';

function nombre(valeur) {
  if (valeur === null || valeur === undefined || valeur === '') return null;
  const n = Number(valeur);
  return Number.isFinite(n) ? n : null;
}

// "1732790000" (secondes), "1732790000000" (millisecondes) ou date ISO -> date ISO
function dateDe(valeur) {
  const maintenant = new Date();
  if (!valeur) return maintenant.toISOString();
  let d;
  if (/^\d+$/.test(String(valeur))) {
    const n = Number(valeur);
    d = new Date(String(valeur).length >= 13 ? n : n * 1000);
  } else {
    d = new Date(valeur);
  }
  // Date invalide ou dans le futur : on prend l'heure actuelle
  if (isNaN(d.getTime()) || d > maintenant) return maintenant.toISOString();
  return d.toISOString();
}

async function recevoir(request) {
  const p = request.nextUrl.searchParams;

  // Ancien format (OsmAnd) : tout est dans l'adresse, vitesse en nœuds
  let identifiant = p.get('id') || p.get('deviceid');
  let latitude = nombre(p.get('lat'));
  let longitude = nombre(p.get('lon'));
  let precision = nombre(p.get('accuracy'));
  let vitesseKmh = nombre(p.get('speed')) != null ? nombre(p.get('speed')) * 1.852 : null;
  let horodatage = p.get('timestamp');

  // Nouveau format : JSON envoyé dans le corps, vitesse en m/s
  if (request.method === 'POST') {
    const texte = await request.text();
    if (texte) {
      try {
        const json = JSON.parse(texte);
        const position = json.location || {};
        const coords = position.coords || {};
        identifiant = json.device_id || identifiant;
        if (coords.latitude != null && coords.longitude != null) {
          latitude = nombre(coords.latitude);
          longitude = nombre(coords.longitude);
          precision = nombre(coords.accuracy);
          vitesseKmh = nombre(coords.speed) != null && coords.speed >= 0 ? coords.speed * 3.6 : null;
          horodatage = position.timestamp || horodatage;
        }
      } catch {
        // Formulaire classique : id=...&lat=...&lon=...
        const f = new URLSearchParams(texte);
        identifiant = identifiant || f.get('id') || f.get('deviceid');
        latitude = latitude ?? nombre(f.get('lat'));
        longitude = longitude ?? nombre(f.get('lon'));
        precision = precision ?? nombre(f.get('accuracy'));
        if (vitesseKmh == null && nombre(f.get('speed')) != null) vitesseKmh = nombre(f.get('speed')) * 1.852;
        horodatage = horodatage || f.get('timestamp');
      }
    }
  }

  if (!identifiant || latitude == null || longitude == null) {
    return new Response('Données incomplètes', { status: 400 });
  }

  const supabase = supabaseServeur();
  const { data, error } = await supabase
    .from('planning_vehicules')
    .update({
      latitude,
      longitude,
      precision_m: precision,
      vitesse_kmh: vitesseKmh,
      derniere_position: dateDe(horodatage),
    })
    .eq('cle_traccar', identifiant)
    .eq('suivi_gps', true)
    .select('id');

  if (error) return new Response('Erreur', { status: 500 });
  if (!data || data.length === 0) return new Response('Appareil inconnu ou suivi désactivé', { status: 404 });

  return new Response('OK', { status: 200 });
}

export async function GET(request) {
  return recevoir(request);
}

export async function POST(request) {
  return recevoir(request);
}
