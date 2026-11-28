'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import {
  TYPES_EVENEMENT,
  STATUTS,
  MOIS,
  dateIso,
  dernierJourDuMois,
  dateCourte,
  couleurCircuit,
} from '../../../lib/planning';
import TableauPlanning from '../../../components/TableauPlanning';
import Inscriptions from './Inscriptions';
import '../commun.css';
import './planning.css';

const EVENEMENT_VIDE = {
  type: 'DPS',
  fc_type: 'PSE',
  titre: '',
  lieu: '',
  lieu_precis: '',
  date_debut: '',
  date_fin: '',
  heure_debut: '',
  heure_fin: '',
  heure_debut_2: '',
  heure_fin_2: '',
  note_horaires: '',
  note_diagonale: '',
  convoi: '',
  note_titre: '',
  circuits: [],
  nb_prevus: '',
  vehicules_bas: '',
  nb_places: '',
  tenue: '',
  participants_externes: '',
  infos: '',
  consignes: '',
  statut: 'EN_ATTENTE',
  hors_departement: false,
  convocation_envoyee: false,
  message_rdv: false,
  vehicules: [],
};

const CIRCUIT_VIDE = {
  nom: '',
  debut: '',
  fin: '',
  equipe: '',
  lieu_court: '',
  depart: '',
  rdv: '',
  lieu: '',
};

// Met les données au format attendu par le tableau
function normaliser(ev) {
  return {
    ...ev,
    vehicules: ev.planning_evenement_vehicules
      .map((x) => x.planning_vehicules?.nom)
      .filter(Boolean)
      .sort(),
    affectations: ev.planning_affectations.map((a) => ({
      id: a.id,
      prenom: a.externe || a.planning_membres?.prenom || '?',
      nom: a.externe ? '' : a.planning_membres?.nom || '',
      externe: a.externe || null,
      role: a.role,
      fonction: a.fonction,
      equipe: a.equipe,
      statut_presence: a.statut_presence,
      mineur: !!a.planning_membres?.mineur,
      moi: false,
    })),
  };
}

export default function Planning() {
  const maintenant = new Date();
  const [annee, setAnnee] = useState(maintenant.getFullYear());
  const [mois, setMois] = useState(maintenant.getMonth());
  const [evenements, setEvenements] = useState([]);
  const [vehicules, setVehicules] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [formulaire, setFormulaire] = useState(null);
  const [inscriptionsDe, setInscriptionsDe] = useState(null);
  const [erreur, setErreur] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);

  // ----- Chargement -----

  async function charger() {
    setChargement(true);
    const debutMois = dateIso(annee, mois, 1);
    const finMois = dateIso(annee, mois, dernierJourDuMois(annee, mois));
    const debutRecherche = dateIso(mois === 0 ? annee - 1 : annee, (mois + 11) % 12, 1);

    const { data, error } = await supabase
      .from('planning_evenements')
      .select(
        '*, ' +
          'planning_evenement_vehicules(vehicule_id, planning_vehicules(nom)), ' +
          'planning_affectations(id, membre_id, externe, role, fonction, equipe, statut_presence, ' +
          'planning_membres(nom, prenom, qualification, mineur))'
      )
      .gte('date_debut', debutRecherche)
      .lte('date_debut', finMois)
      .order('date_debut')
      .order('heure_debut', { nullsFirst: true });

    if (!error) {
      setEvenements(data.filter((ev) => (ev.date_fin || ev.date_debut) >= debutMois));
    }
    setChargement(false);
  }

  useEffect(() => {
    charger();
  }, [annee, mois]);

  useEffect(() => {
    supabase
      .from('planning_vehicules')
      .select('id, nom, actif')
      .order('nom')
      .then(({ data }) => setVehicules(data || []));
  }, []);

  // ----- Formulaire -----

  function ouvrirAjout() {
    setErreur('');
    const memeMois = annee === maintenant.getFullYear() && mois === maintenant.getMonth();
    const jour = memeMois ? maintenant.getDate() : 1;
    setFormulaire({ ...EVENEMENT_VIDE, date_debut: dateIso(annee, mois, jour) });
  }

  function ouvrirDepuis(ev, copie) {
    setErreur('');
    setFormulaire({
      id: copie ? undefined : ev.id,
      type: ev.type,
      fc_type: ev.fc_type || 'PSE',
      titre: ev.titre,
      lieu: ev.lieu || '',
      lieu_precis: ev.lieu_precis || '',
      date_debut: ev.date_debut,
      date_fin: ev.date_fin || '',
      heure_debut: ev.heure_debut ? ev.heure_debut.slice(0, 5) : '',
      heure_fin: ev.heure_fin ? ev.heure_fin.slice(0, 5) : '',
      heure_debut_2: ev.heure_debut_2 ? ev.heure_debut_2.slice(0, 5) : '',
      heure_fin_2: ev.heure_fin_2 ? ev.heure_fin_2.slice(0, 5) : '',
      note_horaires: ev.note_horaires || '',
      note_diagonale: ev.note_diagonale || '',
      convoi: ev.convoi || '',
      note_titre: ev.note_titre || '',
      circuits: (ev.circuits || []).map((c) => ({ ...CIRCUIT_VIDE, ...c })),
      nb_prevus: ev.nb_prevus ?? '',
      vehicules_bas: ev.vehicules_bas || '',
      nb_places: ev.nb_places ?? '',
      tenue: ev.tenue || '',
      participants_externes: ev.participants_externes || '',
      infos: ev.infos || '',
      consignes: ev.consignes || '',
      statut: copie ? 'EN_ATTENTE' : ev.statut,
      hors_departement: !!ev.hors_departement,
      convocation_envoyee: copie ? false : ev.convocation_envoyee,
      message_rdv: copie ? false : ev.message_rdv,
      vehicules: ev.planning_evenement_vehicules.map((x) => x.vehicule_id),
    });
  }

  function changer(champ, valeur) {
    setFormulaire((f) => ({ ...f, [champ]: valeur }));
  }

  function basculerVehicule(id) {
    setFormulaire((f) => ({
      ...f,
      vehicules: f.vehicules.includes(id)
        ? f.vehicules.filter((v) => v !== id)
        : [...f.vehicules, id],
    }));
  }

  // ----- Circuits (Trail des Châteaux) -----

  function ajouterCircuit() {
    setFormulaire((f) => {
      const n = f.circuits.length + 1;
      const nom = `${n}${n === 1 ? 'er' : 'em'} Circuit`;
      return { ...f, circuits: [...f.circuits, { ...CIRCUIT_VIDE, nom }] };
    });
  }

  function changerCircuit(index, champ, valeur) {
    setFormulaire((f) => ({
      ...f,
      circuits: f.circuits.map((c, k) => (k === index ? { ...c, [champ]: valeur } : c)),
    }));
  }

  function retirerCircuit(index) {
    setFormulaire((f) => ({ ...f, circuits: f.circuits.filter((_, k) => k !== index) }));
  }

  async function enregistrer(e) {
    e.preventDefault();
    setErreur('');
    const f = formulaire;

    if (f.date_fin && f.date_fin < f.date_debut) {
      setErreur('La date de fin est avant la date de début.');
      return;
    }

    // Circuits : on enlève les espaces en trop et les circuits vides
    const circuits = f.circuits
      .map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v || '').trim()])))
      .filter((c) => Object.values(c).some(Boolean));

    const donnees = {
      type: f.type,
      fc_type: f.type === 'FORMATION_CONTINUE' ? f.fc_type : null,
      titre: f.titre.trim(),
      lieu: f.lieu.trim() || null,
      lieu_precis: f.lieu_precis.trim() || null,
      date_debut: f.date_debut,
      date_fin: f.date_fin && f.date_fin !== f.date_debut ? f.date_fin : null,
      heure_debut: f.heure_debut || null,
      heure_fin: f.heure_fin || null,
      heure_debut_2: f.heure_debut_2 || null,
      heure_fin_2: f.heure_fin_2 || null,
      note_horaires: f.note_horaires.trim() || null,
      note_diagonale: f.note_diagonale.trim() || null,
      convoi: f.convoi.trim() || null,
      note_titre: f.note_titre.trim() || null,
      circuits: f.type === 'TRAIL_CHATEAUX' && circuits.length > 0 ? circuits : null,
      nb_prevus: f.nb_prevus === '' || f.nb_prevus === null ? null : Number(f.nb_prevus),
      // On garde les lignes vides du milieu (elles servent à sauter une ligne)
      vehicules_bas: f.vehicules_bas.replace(/\s+$/, '') || null,
      nb_places: f.nb_places === '' || f.nb_places === null ? null : Number(f.nb_places),
      tenue: f.tenue.trim() || null,
      participants_externes: f.participants_externes.trim() || null,
      infos: f.infos.trim() || null,
      consignes: f.consignes.trim() || null,
      statut: f.statut,
      hors_departement: f.hors_departement,
      convocation_envoyee: f.convocation_envoyee,
      message_rdv: f.message_rdv,
    };

    setEnregistrement(true);

    let id = f.id;
    if (id) {
      const { error } = await supabase.from('planning_evenements').update(donnees).eq('id', id);
      if (error) {
        setEnregistrement(false);
        setErreur('Erreur : ' + error.message);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from('planning_evenements')
        .insert(donnees)
        .select('id')
        .single();
      if (error) {
        setEnregistrement(false);
        setErreur('Erreur : ' + error.message);
        return;
      }
      id = data.id;
    }

    await supabase.from('planning_evenement_vehicules').delete().eq('evenement_id', id);
    if (f.vehicules.length > 0) {
      await supabase
        .from('planning_evenement_vehicules')
        .insert(f.vehicules.map((vehicule_id) => ({ evenement_id: id, vehicule_id })));
    }

    setEnregistrement(false);
    setFormulaire(null);

    const [a, m] = f.date_debut.split('-').map(Number);
    if (a === annee && m - 1 === mois) {
      charger();
    } else {
      setAnnee(a);
      setMois(m - 1);
    }
  }

  // ----- Actions du tableau -----

  async function basculerCase(ev, champ) {
    const valeur = !ev[champ];
    setEvenements((liste) => liste.map((x) => (x.id === ev.id ? { ...x, [champ]: valeur } : x)));
    await supabase.from('planning_evenements').update({ [champ]: valeur }).eq('id', ev.id);
  }

  async function supprimer(ev) {
    const ok = window.confirm(
      `Supprimer « ${ev.titre} » du ${dateCourte(ev.date_debut)} ?\n\n` +
        'Les inscriptions des secouristes seront aussi supprimées.\n' +
        'Pour garder une trace, mets plutôt le statut "Annulé".'
    );
    if (!ok) return;
    await supabase.from('planning_evenements').delete().eq('id', ev.id);
    charger();
  }

  const actions = {
    modifier: (ev) => ouvrirDepuis(ev, false),
    dupliquer: (ev) => ouvrirDepuis(ev, true),
    supprimer,
    inscriptions: (ev) => setInscriptionsDe(ev),
    basculerCase,
  };

  // ----- Affichage -----

  const vehiculesProposes = formulaire
    ? vehicules.filter((v) => v.actif || formulaire.vehicules.includes(v.id))
    : [];

  const estAstreinte = formulaire && formulaire.type === 'ASTREINTE';
  const estDefile13 = formulaire && formulaire.type === 'DEFILE_13';
  const estDefile14 = formulaire && formulaire.type === 'DEFILE_14';
  const estDefileJuillet = estDefile13 || estDefile14;
  const estTrail = formulaire && formulaire.type === 'TRAIL_CHATEAUX';
  const estMarathon = formulaire && formulaire.type === 'MARATHON_CHEVERNY';

  return (
    <div>
      <div className="barre-outils">
        <h1>Planning {MOIS[mois]} {annee}</h1>
        <div className="barre-droite">
          <button className="btn" onClick={ouvrirAjout}>
            + Nouvel événement
          </button>
        </div>
      </div>

      <div className="navigation-annee">
        <button className="btn petit gris" onClick={() => setAnnee(annee - 1)}>◀ {annee - 1}</button>
        <strong>{annee}</strong>
        <button className="btn petit gris" onClick={() => setAnnee(annee + 1)}>{annee + 1} ▶</button>
      </div>

      <div className="onglets-mois">
        {MOIS.map((nom, i) => (
          <button key={nom} className={i === mois ? 'actif' : ''} onClick={() => setMois(i)}>
            {nom}
          </button>
        ))}
      </div>

      {chargement ? (
        <div className="tableau-conteneur"><div className="vide">Chargement…</div></div>
      ) : (
        <TableauPlanning
          titre={MOIS[mois]}
          evenements={evenements.map(normaliser)}
          mode="admin"
          actions={actions}
        />
      )}

      {/* ----- Fenêtre des inscriptions ----- */}
      {inscriptionsDe && (
        <Inscriptions
          evenement={inscriptionsDe}
          onFermer={() => {
            setInscriptionsDe(null);
            charger();
          }}
        />
      )}

      {/* ----- Fenêtre création / modification ----- */}
      {formulaire && (
        <div className="fond-fenetre" onClick={() => setFormulaire(null)}>
          <form className="fenetre large" onClick={(e) => e.stopPropagation()} onSubmit={enregistrer}>
            <h2>{formulaire.id ? 'Modifier l\'événement' : 'Nouvel événement'}</h2>

            <div className="grille-formulaire">
              <div className="champ">
                <label>Type</label>
                <select value={formulaire.type} onChange={(e) => changer('type', e.target.value)}>
                  {TYPES_EVENEMENT.map((t) => (
                    <option key={t.code} value={t.code}>{t.nom}</option>
                  ))}
                </select>
              </div>

              <div className="champ">
                <label>Statut</label>
                <select value={formulaire.statut} onChange={(e) => changer('statut', e.target.value)}>
                  {STATUTS.map((s) => (
                    <option key={s.code} value={s.code}>{s.nom}</option>
                  ))}
                </select>
              </div>

              {formulaire.type === 'FORMATION_CONTINUE' && (
                <div className="champ pleine-largeur">
                  <label>Formation continue de :</label>
                  <select value={formulaire.fc_type} onChange={(e) => changer('fc_type', e.target.value)}>
                    <option value="PSE">Secouristes — PSE1 / PSE2</option>
                    <option value="FORMATEUR">Formateurs — FPSC / FPSE / FF</option>
                  </select>
                </div>
              )}

              <div className="champ pleine-largeur">
                <div className="cases">
                  <label style={{ background: '#ffc000', padding: '4px 10px', borderRadius: 6 }}>
                    <input
                      type="checkbox"
                      checked={formulaire.hors_departement}
                      onChange={(e) => changer('hors_departement', e.target.checked)}
                    />
                    DPS hors département
                  </label>
                </div>
              </div>

              <div className="champ pleine-largeur">
                <label>Titre (manifestation)</label>
                <input
                  placeholder={estAstreinte ? "ex : ASTREINTE FIN D'ANNÉE" : 'ex : Marathon Perche V.'}
                  value={formulaire.titre}
                  onChange={(e) => changer('titre', e.target.value)}
                  required
                  autoFocus
                />
              </div>

              {(estTrail || estMarathon) && (
                <div className="champ pleine-largeur">
                  <label>Note sous le titre (en bleu)</label>
                  <input
                    placeholder={estMarathon ? 'ex : (32 secouristes ?)' : 'ex : (27 secouristes ?)'}
                    value={formulaire.note_titre}
                    onChange={(e) => changer('note_titre', e.target.value)}
                  />
                </div>
              )}

              <div className="champ">
                <label>
                  {estTrail || estMarathon
                    ? 'Lieu (commune — Entrée pour passer à la ligne)'
                    : 'Lieu (commune)'}
                </label>
                {estTrail || estMarathon ? (
                  <textarea
                    rows={3}
                    placeholder={estMarathon ? 'ex : CHEVERNY 41' : 'ex : Maslives\nBlois\nCheverny'}
                    value={formulaire.lieu}
                    onChange={(e) => changer('lieu', e.target.value)}
                  />
                ) : (
                  <input
                    placeholder={estAstreinte ? 'ex : CH BLOIS 41' : 'ex : NAVEIL 41'}
                    value={formulaire.lieu}
                    onChange={(e) => changer('lieu', e.target.value)}
                  />
                )}
              </div>

              <div className="champ">
                <label style={estAstreinte ? { color: '#7030a0' } : {}}>
                  {estAstreinte ? 'Bandeau violet (texte)' : 'Lieu précis / adresse'}
                </label>
                <input
                  placeholder={
                    estAstreinte
                      ? 'ex : ASTREINTE SAMU 41'
                      : estTrail
                        ? 'ex : RDV Château de Cheverny :'
                        : estMarathon
                          ? 'ex : RDV Château de Cheverny'
                          : 'ex : Salle des Fêtes de Naveil'
                  }
                  value={formulaire.lieu_precis}
                  onChange={(e) => changer('lieu_precis', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Date de début</label>
                <input
                  type="date"
                  value={formulaire.date_debut}
                  onChange={(e) => changer('date_debut', e.target.value)}
                  required
                />
              </div>

              <div className="champ">
                <label>Date de fin (si plusieurs jours)</label>
                <input
                  type="date"
                  value={formulaire.date_fin}
                  min={formulaire.date_debut}
                  onChange={(e) => changer('date_fin', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Heure de début</label>
                <input
                  type="time"
                  value={formulaire.heure_debut}
                  onChange={(e) => changer('heure_debut', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Heure de fin</label>
                <input
                  type="time"
                  value={formulaire.heure_fin}
                  onChange={(e) => changer('heure_fin', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>2e créneau — début (facultatif, ex : après-midi)</label>
                <input
                  type="time"
                  value={formulaire.heure_debut_2}
                  onChange={(e) => changer('heure_debut_2', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>2e créneau — fin</label>
                <input
                  type="time"
                  value={formulaire.heure_fin_2}
                  onChange={(e) => changer('heure_fin_2', e.target.value)}
                />
              </div>

              {/* ----- Marathon de Cheverny ----- */}
              {estMarathon && (
                <>
                  <div className="champ">
                    <label>Secouristes prévus (sous les horaires)</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="ex : 34"
                      value={formulaire.nb_prevus}
                      onChange={(e) => changer('nb_prevus', e.target.value)}
                    />
                  </div>
                  <div className="champ">
                    <label style={{ fontSize: 12, color: '#666' }}>
                      Les équipes et les secouristes réels sont comptés automatiquement.
                    </label>
                  </div>
                  <div className="champ pleine-largeur">
                    <label>
                      Véhicules des lignes du bas — une ligne chacun, dans l'ordre : d'abord les
                      renforts, puis chaque ligne de fonctions (ligne vide = case vide)
                    </label>
                    <textarea
                      rows={4}
                      placeholder={'V.P.S.P. FFSS 89\nP.M.A.\nV.L.C. 41\nV.L.T.T. 41'}
                      value={formulaire.vehicules_bas}
                      onChange={(e) => changer('vehicules_bas', e.target.value)}
                    />
                  </div>
                </>
              )}

              {/* ----- Circuits du Trail des Châteaux ----- */}
              {estTrail && (
                <div className="champ pleine-largeur">
                  <label>Circuits (couleur automatique : bleu, rouge, vert, violet…)</label>

                  {formulaire.circuits.map((c, k) => (
                    <div
                      key={k}
                      style={{
                        border: `2px solid ${couleurCircuit(k)}`,
                        borderRadius: 8,
                        padding: 10,
                        marginBottom: 10,
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 8,
                      }}
                    >
                      <input
                        placeholder="Nom (ex : 1er Circuit)"
                        value={c.nom}
                        onChange={(e) => changerCircuit(k, 'nom', e.target.value)}
                        style={{ color: couleurCircuit(k), fontWeight: 700 }}
                      />
                      <input
                        placeholder="Équipe (ex : 1 équipe de 3)"
                        value={c.equipe}
                        onChange={(e) => changerCircuit(k, 'equipe', e.target.value)}
                      />
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        De
                        <input
                          type="time"
                          value={c.debut}
                          onChange={(e) => changerCircuit(k, 'debut', e.target.value)}
                        />
                      </label>
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        à
                        <input
                          type="time"
                          value={c.fin}
                          onChange={(e) => changerCircuit(k, 'fin', e.target.value)}
                        />
                      </label>
                      <input
                        placeholder="Lieu court, sous les horaires (ex : S. des F. Maslives)"
                        value={c.lieu_court}
                        onChange={(e) => changerCircuit(k, 'lieu_court', e.target.value)}
                      />
                      <input
                        placeholder="Départ, sous le RDV (ex : 0630 1er départ)"
                        value={c.depart}
                        onChange={(e) => changerCircuit(k, 'depart', e.target.value)}
                      />
                      <input
                        style={{ gridColumn: 'span 2' }}
                        placeholder="RDV, colonne Informations (ex : RDV au PCO de Cheverny : 06h30 pour 1er départ à 06h45)"
                        value={c.rdv}
                        onChange={(e) => changerCircuit(k, 'rdv', e.target.value)}
                      />
                      <input
                        style={{ gridColumn: 'span 2' }}
                        placeholder="Lieu complet, en couleur dans Informations (ex : La salle des fêtes de Maslives)"
                        value={c.lieu}
                        onChange={(e) => changerCircuit(k, 'lieu', e.target.value)}
                      />
                      <div style={{ gridColumn: 'span 2', textAlign: 'right' }}>
                        <button type="button" className="btn petit gris" onClick={() => retirerCircuit(k)}>
                          🗑️ Retirer ce circuit
                        </button>
                      </div>
                    </div>
                  ))}

                  <div>
                    <button type="button" className="btn petit" onClick={ajouterCircuit}>
                      + Ajouter un circuit
                    </button>
                  </div>
                </div>
              )}

              {estDefileJuillet && (
                <div className="champ pleine-largeur">
                  <label>Note sous les horaires (en bleu, Entrée pour passer à la ligne)</label>
                  <textarea
                    rows={2}
                    placeholder={
                      estDefile14
                        ? 'ex : Mise en place\ndes\nvéhicules'
                        : 'ex : 19h00 mise en place des véhicules rue Denis Papin'
                    }
                    value={formulaire.note_horaires}
                    onChange={(e) => changer('note_horaires', e.target.value)}
                  />
                </div>
              )}

              {estDefile13 && (
                <div className="champ pleine-largeur">
                  <label>Texte en diagonale (Entrée pour passer à la ligne)</label>
                  <textarea
                    rows={2}
                    placeholder={'ex : 2 ou 3 secouristes\npar véhicule'}
                    value={formulaire.note_diagonale}
                    onChange={(e) => changer('note_diagonale', e.target.value)}
                  />
                </div>
              )}

              {estDefile14 && (
                <div className="champ pleine-largeur">
                  <label>Convoi — un véhicule par ligne, dans l'ordre (le 1er = Chef de groupe)</label>
                  <textarea
                    rows={7}
                    placeholder={
                      'V.L.T.T. 41 + remorque Mat\nV.L.C. 41 + remorque quad\nV.P.S.P. 12\nV.P.S.P. 13\nV.P.S.P. 14\nV.P.S.P. 15\nV.P.L. 41 + V.P.S.T.T'
                    }
                    value={formulaire.convoi}
                    onChange={(e) => changer('convoi', e.target.value)}
                  />
                </div>
              )}

              <div className="champ">
                <label>Nombre de places</label>
                <input
                  type="number"
                  min="0"
                  placeholder="ex : 6 (vide = pas de limite)"
                  value={formulaire.nb_places}
                  onChange={(e) => changer('nb_places', e.target.value)}
                />
              </div>

              <div className="champ">
                <label>Tenue</label>
                <input
                  placeholder="ex : Polo Casquette Pantalon - Rangers"
                  value={formulaire.tenue}
                  onChange={(e) => changer('tenue', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>Participants extérieurs (séparés par des virgules, 1 case par nom)</label>
                <input
                  placeholder="ex : AAJB Natation, AAJB Natation, AAJB Natation"
                  value={formulaire.participants_externes}
                  onChange={(e) => changer('participants_externes', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>
                  {estTrail
                    ? 'Informations en plus (sous les RDV des circuits)'
                    : estMarathon
                      ? 'Informations (les lignes qui commencent par « ( » sont en rouge)'
                      : 'Informations (colonne INFORMATIONS : départ, RDV, briefing…)'}
                </label>
                <textarea
                  rows={estMarathon ? 5 : 3}
                  placeholder={
                    estTrail
                      ? 'ex : RDV au PCO de Cheverny : 07h00 pour conducteur VL Caducée\nRDV au PCO VPSP 89 arrivé entre 10h00 et 11h00'
                      : estMarathon
                        ? "ex : RDV au PCO de Cheverny : pour l'ensemble des secouristes\n(Prévoir V.P.S.T.T. pour le parc du Château de Cheverny)\n(Briefing à 0700 au PCO avant mise en place du dispositif)"
                        : 'ex : Départ 14h30 de Cour-Cheverny - montage PMA PCO\nRDV Briefing 17h30 à Naveil'
                  }
                  value={formulaire.infos}
                  onChange={(e) => changer('infos', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>
                  {estDefileJuillet
                    ? 'Bande du bas (la tenue est ajoutée automatiquement)'
                    : 'Consignes (bande jaune, texte rouge, sous les équipes)'}
                </label>
                <textarea
                  rows={2}
                  placeholder={
                    estDefileJuillet
                      ? 'ex : Déplacement en convoi'
                      : "ex : 4 radios portatives (N° tel donné à l'organisateur : 06 87 82 79 33)"
                  }
                  value={formulaire.consignes}
                  onChange={(e) => changer('consignes', e.target.value)}
                />
              </div>

              <div className="champ pleine-largeur">
                <label>Véhicules</label>
                <div className="cases">
                  {vehiculesProposes.map((v) => (
                    <label key={v.id}>
                      <input
                        type="checkbox"
                        checked={formulaire.vehicules.includes(v.id)}
                        onChange={() => basculerVehicule(v.id)}
                      />
                      {v.nom}
                    </label>
                  ))}
                </div>
              </div>

              <div className="champ pleine-largeur">
                <div className="cases">
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.message_rdv}
                      onChange={(e) => changer('message_rdv', e.target.checked)}
                    />
                    Mess. RDV
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={formulaire.convocation_envoyee}
                      onChange={(e) => changer('convocation_envoyee', e.target.checked)}
                    />
                    Conv.
                  </label>
                </div>
              </div>
            </div>

            {erreur && <div className="message-erreur">{erreur}</div>}

            <div className="boutons-fenetre">
              <button type="button" className="btn gris" onClick={() => setFormulaire(null)}>
                Annuler
              </button>
              <button type="submit" className="btn" disabled={enregistrement}>
                {enregistrement ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
