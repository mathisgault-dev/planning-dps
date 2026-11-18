'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { infoQualification } from '../../../lib/constantes';
import { dateCourte } from '../../../lib/planning';
import {
  ROLES,
  STATUTS_PRESENCE,
  FONCTIONS,
  roleParDefaut,
  nomCourt,
  grouperParEquipe,
  verifierEquipe,
} from '../../../lib/affectations';
import './inscriptions.css';

export default function Inscriptions({ evenement, onFermer }) {
  const [membres, setMembres] = useState([]);
  const [affectations, setAffectations] = useState([]);
  const [recherche, setRecherche] = useState('');
  const [equipeCible, setEquipeCible] = useState(1);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  async function charger() {
    const [m, a] = await Promise.all([
      supabase.from('planning_membres').select('*').order('nom').order('prenom'),
      supabase.from('planning_affectations').select('*').eq('evenement_id', evenement.id),
    ]);
    setMembres(m.data || []);
    setAffectations(a.data || []);
    setChargement(false);
  }

  useEffect(() => {
    charger();
  }, []);

  const membreParId = Object.fromEntries(membres.map((m) => [m.id, m]));
  const getMembre = (a) => membreParId[a.membre_id];

  // ----- Ajouter -----

  async function ajouter(membre) {
    setErreur('');
    const { data, error } = await supabase
      .from('planning_affectations')
      .insert({
        evenement_id: evenement.id,
        membre_id: membre.id,
        role: roleParDefaut(membre),
        equipe: equipeCible ? Number(equipeCible) : null,
        statut_presence: 'INSCRIT',
      })
      .select()
      .single();

    if (error) {
      setErreur(
        error.code === '23505' ? 'Cette personne est déjà inscrite.' : 'Erreur : ' + error.message
      );
      return;
    }
    setAffectations((liste) => [...liste, data]);
    setRecherche('');
  }

  // ----- Modifier (enregistré tout de suite) -----

  function changerLocal(aff, champ, valeur) {
    setAffectations((liste) => liste.map((x) => (x.id === aff.id ? { ...x, [champ]: valeur } : x)));
  }

  async function sauver(aff, champ, valeur) {
    changerLocal(aff, champ, valeur);
    const { error } = await supabase
      .from('planning_affectations')
      .update({ [champ]: valeur })
      .eq('id', aff.id);
    if (error) setErreur('Erreur : ' + error.message);
  }

  async function retirer(aff) {
    await supabase.from('planning_affectations').delete().eq('id', aff.id);
    setAffectations((liste) => liste.filter((x) => x.id !== aff.id));
  }

  // ----- Recherche -----

  const dejaInscrits = new Set(affectations.map((a) => a.membre_id));
  const texte = recherche.trim().toLowerCase();
  const resultats = texte
    ? membres
        .filter((m) => !dejaInscrits.has(m.id))
        .filter(
          (m) =>
            m.nom.toLowerCase().includes(texte) ||
            m.prenom.toLowerCase().includes(texte)
        )
        .slice(0, 8)
    : [];

  // Numéros d'équipe proposés : 1 à 10 (ou plus si besoin)
  const maxEquipe = Math.max(10, ...affectations.map((a) => (a.equipe || 0) + 1));
  const numerosEquipes = Array.from({ length: maxEquipe }, (_, i) => i + 1);

  const groupes = grouperParEquipe(affectations, getMembre);

  return (
    <div className="fond-fenetre" onClick={onFermer}>
      <div className="fenetre tres-large" onClick={(e) => e.stopPropagation()}>
        <h2>
          Inscriptions — {evenement.titre} ({dateCourte(evenement.date_debut)})
        </h2>
        <p style={{ marginTop: -8, color: '#555' }}>
          {affectations.length} personne{affectations.length > 1 ? 's' : ''} inscrite
          {affectations.length > 1 ? 's' : ''} · les modifications sont enregistrées automatiquement
        </p>

        {/* ----- Ajout ----- */}
        <div className="zone-ajout">
          <div className="champ">
            <label>Ajouter un membre</label>
            <input
              placeholder="🔍 Tape un nom ou un prénom…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              autoFocus
            />
          </div>
          <div className="champ petit">
            <label>Dans l'équipe</label>
            <select value={equipeCible} onChange={(e) => setEquipeCible(e.target.value)}>
              <option value="">Hors équipe</option>
              {numerosEquipes.map((n) => (
                <option key={n} value={n}>Équipe {n}</option>
              ))}
            </select>
          </div>
        </div>

        {resultats.length > 0 && (
          <div className="resultats">
            {resultats.map((m) => {
              const q = infoQualification(m.qualification);
              return (
                <button key={m.id} type="button" className="resultat" onClick={() => ajouter(m)}>
                  <strong>+ {m.prenom} {m.nom}</strong>
                  <span className="badge" style={{ background: q.couleur }}>{q.nom}</span>
                  {m.mineur && <span className="badge" style={{ background: 'var(--orange)' }}>Mineur</span>}
                  {m.bloque && <span className="badge" style={{ background: 'var(--rouge)' }}>Bloqué</span>}
                </button>
              );
            })}
          </div>
        )}
        {texte && resultats.length === 0 && (
          <div style={{ marginTop: 8, color: '#777' }}>Aucun membre trouvé (ou déjà inscrit).</div>
        )}

        {erreur && <div className="message-erreur">{erreur}</div>}

        {/* ----- Liste par équipe ----- */}
        {chargement ? (
          <div className="vide">Chargement…</div>
        ) : groupes.length === 0 ? (
          <div className="vide">Personne n'est encore inscrit.</div>
        ) : (
          groupes.map(([numero, liste]) => {
            const verif =
              numero === 0
                ? null
                : verifierEquipe(
                    liste.map((a) => ({ ...a, mineur: getMembre(a)?.mineur }))
                  );
            return (
              <div key={numero} className="groupe-inscription">
                <div className="groupe-entete">
                  <span>{numero === 0 ? 'Hors équipe (fonctions, conducteurs, formateurs…)' : `Équipe ${numero}`}</span>
                  {verif && (
                    <span className={'verif ' + (verif.ok ? 'ok' : 'ko')}>
                      {verif.ok ? `✅ ${verif.nom} conforme` : `⚠️ ${verif.nom} : ${verif.problemes.join(', ')}`}
                    </span>
                  )}
                </div>

                <div className="ligne-inscription titres-colonnes">
                  <span>Nom</span>
                  <span>Rôle</span>
                  <span>Équipe</span>
                  <span>Fonction</span>
                  <span>Présence</span>
                  <span></span>
                </div>

                {liste.map((a) => {
                  const m = getMembre(a);
                  const q = infoQualification(m?.qualification);
                  return (
                    <div key={a.id} className="ligne-inscription">
                      <div>
                        <strong>{m ? `${m.prenom} ${m.nom}` : '?'}</strong>{' '}
                        <span className="badge" style={{ background: q.couleur }}>{q.nom}</span>
                        {m?.mineur && <span className="badge" style={{ background: 'var(--orange)' }}>Mineur</span>}
                      </div>

                      <select value={a.role || 'AUTRE'} onChange={(e) => sauver(a, 'role', e.target.value)}>
                        {ROLES.map((r) => (
                          <option key={r.code} value={r.code}>{r.nom}</option>
                        ))}
                      </select>

                      <select
                        value={a.equipe || ''}
                        onChange={(e) => sauver(a, 'equipe', e.target.value ? Number(e.target.value) : null)}
                      >
                        <option value="">—</option>
                        {numerosEquipes.map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>

                      <input
                        list="liste-fonctions"
                        placeholder="—"
                        value={a.fonction || ''}
                        onChange={(e) => changerLocal(a, 'fonction', e.target.value)}
                        onBlur={(e) => sauver(a, 'fonction', e.target.value.trim() || null)}
                      />

                      <select
                        value={a.statut_presence}
                        onChange={(e) => sauver(a, 'statut_presence', e.target.value)}
                      >
                        {STATUTS_PRESENCE.map((s) => (
                          <option key={s.code} value={s.code}>{s.nom}</option>
                        ))}
                      </select>

                      <button type="button" className="btn petit rouge" onClick={() => retirer(a)} title="Retirer">
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })
        )}

        <datalist id="liste-fonctions">
          {FONCTIONS.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>

        <div className="boutons-fenetre">
          <button type="button" className="btn" onClick={onFermer}>
            Terminé
          </button>
        </div>
      </div>
    </div>
  );
}
