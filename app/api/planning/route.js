import { NextResponse } from 'next/server';
import { supabaseServeur } from '../../../lib/supabase';
import { membreConnecte } from '../../../lib/session';
import { dateIso, dernierJourDuMois } from '../../../lib/planning';

export const dynamic = 'force-dynamic';

const SELECTION =
  'id, type, titre, lieu, lieu_precis, date_debut, date_fin, heure_debut, heure_fin, ' +
  'heure_debut_2, heure_fin_2, fc_type, note_horaires, note_diagonale, convoi, note_titre, circuits, ' +
  'nb_prevus, vehicules_bas, ' +
  'infos, tenue, participants_externes, statut, convocation_envoyee, message_rdv, nb_places, consignes, ' +
  'hors_departement, ' +
  'planning_evenement_vehicules(planning_vehicules(nom)), ' +
  'planning_affectations(membre_id, externe, role, fonction, equipe, statut_presence, planning_membres(prenom, nom))';

// On ne renvoie que le nécessaire : prénom + initiale, jamais de téléphone
function nettoyer(ev, moiId) {
  return {
    id: ev.id,
    type: ev.type,
    titre: ev.titre,
    lieu: ev.lieu,
    lieu_precis: ev.lieu_precis,
    date_debut: ev.date_debut,
    date_fin: ev.date_fin,
    heure_debut: ev.heure_debut,
    heure_fin: ev.heure_fin,
    heure_debut_2: ev.heure_debut_2,
    heure_fin_2: ev.heure_fin_2,
    fc_type: ev.fc_type,
    note_horaires: ev.note_horaires,
    note_diagonale: ev.note_diagonale,
    convoi: ev.convoi,
    note_titre: ev.note_titre,
    circuits: ev.circuits,
    nb_prevus: ev.nb_prevus,
    vehicules_bas: ev.vehicules_bas,
    infos: ev.infos,
    tenue: ev.tenue,
    participants_externes: ev.participants_externes,
    statut: ev.statut,
    convocation_envoyee: ev.convocation_envoyee,
    message_rdv: ev.message_rdv,
    nb_places: ev.nb_places,
    consignes: ev.consignes,
    hors_departement: ev.hors_departement,
    vehicules: ev.planning_evenement_vehicules
      .map((x) => x.planning_vehicules?.nom)
      .filter(Boolean)
      .sort(),
    affectations: ev.planning_affectations.map((a) => ({
      prenom: a.externe || a.planning_membres?.prenom || '?',
      nom: a.externe ? '' : (a.planning_membres?.nom || '').charAt(0),
      externe: a.externe || null,
      role: a.role,
      fonction: a.fonction,
      equipe: a.equipe,
      statut_presence: a.statut_presence,
      moi: !!a.membre_id && a.membre_id === moiId,
    })),
  };
}

export async function GET(request) {
  const supabase = supabaseServeur();
  const moi = await membreConnecte(request, supabase);
  if (!moi) {
    return NextResponse.json({ erreur: 'Non connecté' }, { status: 401 });
  }

  const parametres = request.nextUrl.searchParams;
  let evenements = [];

  if (parametres.get('mes') === '1') {
    // ----- Mes prochains postes -----
    const aujourdhui = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

    const { data: mesInscriptions } = await supabase
      .from('planning_affectations')
      .select('evenement_id')
      .eq('membre_id', moi.id);

    const ids = (mesInscriptions || []).map((a) => a.evenement_id);

    if (ids.length > 0) {
      const { data } = await supabase
        .from('planning_evenements')
        .select(SELECTION)
        .in('id', ids)
        .or(`date_debut.gte.${aujourdhui},date_fin.gte.${aujourdhui}`)
        .order('date_debut')
        .order('heure_debut', { nullsFirst: true })
        .limit(50);
      evenements = data || [];
    }
  } else {
    // ----- Planning d'un mois -----
    const maintenant = new Date();
    let annee = parseInt(parametres.get('annee'), 10);
    let mois = parseInt(parametres.get('mois'), 10);
    if (isNaN(annee)) annee = maintenant.getFullYear();
    if (isNaN(mois) || mois < 0 || mois > 11) mois = maintenant.getMonth();

    const debutMois = dateIso(annee, mois, 1);
    const finMois = dateIso(annee, mois, dernierJourDuMois(annee, mois));
    const debutRecherche = dateIso(mois === 0 ? annee - 1 : annee, (mois + 11) % 12, 1);

    const { data } = await supabase
      .from('planning_evenements')
      .select(SELECTION)
      .gte('date_debut', debutRecherche)
      .lte('date_debut', finMois)
      .order('date_debut')
      .order('heure_debut', { nullsFirst: true });

    evenements = (data || []).filter((ev) => (ev.date_fin || ev.date_debut) >= debutMois);
  }

  return NextResponse.json({
    moi: { prenom: moi.prenom },
    evenements: evenements.map((ev) => nettoyer(ev, moi.id)),
  });
}
