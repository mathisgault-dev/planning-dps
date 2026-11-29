'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import '../commun.css';
import './geoloc.css';

// Délai au-delà duquel on considère le signal perdu (2 minutes)
const DELAI_SIGNAL_PERDU_MS = 2 * 60 * 1000;

const STATUTS = {
  disponible: { libelle: 'Disponible', couleur: '#16a34a' },
  en_intervention: { libelle: 'En intervention', couleur: '#dc2626' },
  en_transport: { libelle: 'En transport', couleur: '#ea580c' },
  indisponible: { libelle: 'Indisponible', couleur: '#6b7280' },
};

const CHAMPS =
  'id, nom, actif, suivi_gps, cle_traccar, statut_geoloc, latitude, longitude, ' +
  'vitesse_kmh, precision_m, derniere_position';

// ---------- Carte Leaflet (chargée une seule fois depuis internet, gratuite) ----------

let promesseLeaflet = null;

function chargerLeaflet() {
  if (typeof window !== 'undefined' && window.L) return Promise.resolve(window.L);
  if (promesseLeaflet) return promesseLeaflet;

  promesseLeaflet = new Promise((ok, echec) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => ok(window.L);
    script.onerror = echec;
    document.body.appendChild(script);
  });
  return promesseLeaflet;
}

// ---------- Outils ----------

function echapper(texte) {
  return String(texte ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

function signalPerdu(v) {
  if (!v.derniere_position) return true;
  return Date.now() - new Date(v.derniere_position).getTime() > DELAI_SIGNAL_PERDU_MS;
}

function ilYa(date) {
  if (!date) return 'Aucune position reçue';
  const secondes = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));
  if (secondes < 10) return "Position à l'instant";
  if (secondes < 60) return `Position il y a ${secondes} s`;
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `Position il y a ${minutes} min`;
  const d = new Date(date);
  return `Dernière position à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} le ${d.toLocaleDateString('fr-FR')}`;
}

function statutDe(v) {
  return STATUTS[v.statut_geoloc] || STATUTS.indisponible;
}

function trierParNom(liste) {
  return [...liste].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
}

export default function Geoloc() {
  const [vehicules, setVehicules] = useState([]);
  const [direct, setDirect] = useState(false);
  const [reglages, setReglages] = useState(false);
  const [pret, setPret] = useState(false);
  const [adresseServeur, setAdresseServeur] = useState('');
  const [copie, setCopie] = useState('');
  const [, setTic] = useState(0);

  const zoneCarte = useRef(null);
  const carte = useRef(null);
  const marqueurs = useRef(new Map());
  const premierCentrage = useRef(true);

  const suivis = trierParNom(vehicules.filter((v) => v.suivi_gps));

  // ----- Données -----

  async function charger() {
    const { data, error } = await supabase.from('planning_vehicules').select(CHAMPS).order('nom');
    if (!error) setVehicules(data || []);
  }

  // ----- Création de la carte -----

  useEffect(() => {
    setAdresseServeur(`${window.location.origin}/api/traccar`);

    let annule = false;
    chargerLeaflet()
      .then((L) => {
        if (annule || !zoneCarte.current || carte.current) return;
        carte.current = L.map(zoneCarte.current).setView([47.62, 1.32], 12); // Blois / Villebarou
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; contributeurs <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(carte.current);
        setPret(true);
      })
      .catch(() => window.alert('Impossible de charger la carte. Vérifie ta connexion internet.'));

    return () => {
      annule = true;
      if (carte.current) {
        carte.current.remove();
        carte.current = null;
        marqueurs.current.clear();
      }
    };
  }, []);

  // ----- Temps réel -----

  useEffect(() => {
    charger();

    const canal = supabase
      .channel('geoloc-direct')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planning_vehicules' }, (p) => {
        if (p.eventType === 'DELETE') {
          setVehicules((liste) => liste.filter((v) => v.id !== p.old.id));
        } else {
          setVehicules((liste) => [...liste.filter((v) => v.id !== p.new.id), p.new]);
        }
      })
      .subscribe((etat) => {
        const ok = etat === 'SUBSCRIBED';
        setDirect(ok);
        if (ok) charger(); // rattrape ce qui a pu changer pendant une coupure
      });

    // Mise à jour des "il y a X min" et du signal perdu toutes les 15 s
    const minuterie = setInterval(() => setTic((t) => t + 1), 15000);

    return () => {
      supabase.removeChannel(canal);
      clearInterval(minuterie);
    };
  }, []);

  // ----- Marqueurs sur la carte (à chaque affichage) -----

  useEffect(() => {
    if (!pret || !carte.current) return;
    const L = window.L;
    const presents = new Set();

    for (const v of suivis) {
      if (v.latitude == null || v.longitude == null) continue;
      presents.add(v.id);

      const s = statutDe(v);
      const perdu = signalPerdu(v);
      const icone = L.divIcon({
        className: 'balise-conteneur',
        iconSize: [0, 0],
        html: `<div class="balise ${perdu ? 'perdu' : ''}" style="--c:${s.couleur}">${echapper(v.nom)}</div>`,
      });

      const vitesse = v.vitesse_kmh != null ? `<br>Vitesse : ${Math.round(v.vitesse_kmh)} km/h` : '';
      const precision = v.precision_m != null ? `<br>Précision : ± ${Math.round(v.precision_m)} m` : '';
      const popup =
        `<strong>${echapper(v.nom)}</strong><br>${s.libelle}<br>${ilYa(v.derniere_position)}${vitesse}${precision}` +
        (perdu ? '<br><strong style="color:#dc2626">⚠ Signal perdu</strong>' : '');

      const existant = marqueurs.current.get(v.id);
      if (existant) {
        existant.setLatLng([v.latitude, v.longitude]);
        existant.setIcon(icone);
        existant.setPopupContent(popup);
      } else {
        const m = L.marker([v.latitude, v.longitude], { icon: icone }).addTo(carte.current).bindPopup(popup);
        marqueurs.current.set(v.id, m);
      }
    }

    // Retire les véhicules qui ne sont plus suivis
    for (const [id, m] of marqueurs.current) {
      if (!presents.has(id)) {
        carte.current.removeLayer(m);
        marqueurs.current.delete(id);
      }
    }

    if (premierCentrage.current && presents.size > 0) {
      toutAfficher();
      premierCentrage.current = false;
    }
  });

  // La carte change de taille quand on ouvre / ferme les réglages
  useEffect(() => {
    if (carte.current) setTimeout(() => carte.current && carte.current.invalidateSize(), 50);
  }, [reglages]);

  // ----- Actions -----

  function toutAfficher() {
    if (!carte.current) return;
    const points = suivis
      .filter((v) => v.latitude != null && v.longitude != null)
      .map((v) => [v.latitude, v.longitude]);
    if (points.length === 1) carte.current.setView(points[0], 15);
    else if (points.length > 1) carte.current.fitBounds(points, { padding: [60, 60], maxZoom: 16 });
  }

  function centrerSur(v) {
    const m = marqueurs.current.get(v.id);
    if (!m) {
      window.alert("Ce véhicule n'a pas encore envoyé de position.");
      return;
    }
    carte.current.setView(m.getLatLng(), 16);
    m.openPopup();
  }

  async function changerStatut(v, statut) {
    if (v.statut_geoloc === statut) return;
    setVehicules((liste) => liste.map((x) => (x.id === v.id ? { ...x, statut_geoloc: statut } : x)));
    const { error } = await supabase.from('planning_vehicules').update({ statut_geoloc: statut }).eq('id', v.id);
    if (error) {
      window.alert('Impossible de changer le statut : ' + error.message);
      charger();
    }
  }

  async function basculerSuivi(v) {
    const valeur = !v.suivi_gps;
    setVehicules((liste) => liste.map((x) => (x.id === v.id ? { ...x, suivi_gps: valeur } : x)));
    const { error } = await supabase.from('planning_vehicules').update({ suivi_gps: valeur }).eq('id', v.id);
    if (error) {
      window.alert('Erreur : ' + error.message);
      charger();
    }
  }

  async function nouvelleCle(v) {
    const ok = window.confirm(
      `Créer un nouvel identifiant pour ${v.nom} ?\n\n` +
        "L'ancien ne marchera plus : il faudra taper le nouveau dans Traccar Client sur le téléphone."
    );
    if (!ok) return;
    const cle = crypto.randomUUID().replaceAll('-', '');
    const { error } = await supabase.from('planning_vehicules').update({ cle_traccar: cle }).eq('id', v.id);
    if (error) window.alert('Erreur : ' + error.message);
    charger();
  }

  function copier(texte, quoi) {
    if (navigator.clipboard) navigator.clipboard.writeText(texte);
    setCopie(quoi);
    setTimeout(() => setCopie(''), 1500);
  }

  // ----- Affichage -----

  return (
    <div className="geo">
      <div className="barre-outils">
        <h1>Géolocalisation</h1>
        <div className="barre-droite">
          <span className={'geo-direct' + (direct ? ' ok' : '')}>
            <span className="geo-point" /> {direct ? 'En direct' : 'Connexion…'}
          </span>
          <button className="btn petit gris" onClick={toutAfficher}>
            Tout afficher
          </button>
          <button className="btn petit gris" onClick={() => setReglages(!reglages)}>
            ⚙️ Réglages GPS
          </button>
        </div>
      </div>

      {/* ----- Réglages : quels véhicules sont suivis + identifiants Traccar ----- */}
      {reglages && (
        <div className="geo-reglages">
          <p>
            Dans <strong>Traccar Client</strong> sur le téléphone du véhicule :
            <br />• <strong>URL du serveur</strong> : <code>{adresseServeur}</code>{' '}
            <button className="btn petit gris" onClick={() => copier(adresseServeur, 'adresse')}>
              {copie === 'adresse' ? '✓ Copié' : '📋'}
            </button>
            <br />• <strong>Identifiant de l'appareil</strong> : celui du véhicule ci-dessous.
          </p>

          <table className="geo-table">
            <thead>
              <tr>
                <th>Véhicule</th>
                <th>Suivi GPS</th>
                <th>Identifiant Traccar</th>
              </tr>
            </thead>
            <tbody>
              {trierParNom(vehicules.filter((v) => v.actif || v.suivi_gps)).map((v) => (
                <tr key={v.id}>
                  <td>
                    <strong>{v.nom}</strong>
                  </td>
                  <td>
                    <input type="checkbox" checked={!!v.suivi_gps} onChange={() => basculerSuivi(v)} />
                  </td>
                  <td>
                    {v.suivi_gps ? (
                      <>
                        <code>{v.cle_traccar}</code>{' '}
                        <button className="btn petit gris" onClick={() => copier(v.cle_traccar, v.id)}>
                          {copie === v.id ? '✓ Copié' : '📋'}
                        </button>{' '}
                        <button className="btn petit gris" onClick={() => nouvelleCle(v)} title="Nouvel identifiant">
                          🔄
                        </button>
                      </>
                    ) : (
                      <span className="geo-gris">Coche « Suivi GPS » pour l'afficher</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="geo-principal">
        {/* ----- Liste des véhicules suivis ----- */}
        <div className="geo-liste">
          {suivis.length === 0 && (
            <p className="geo-gris">
              Aucun véhicule suivi. Ouvre <strong>⚙️ Réglages GPS</strong> et coche « Suivi GPS ».
            </p>
          )}

          {suivis.map((v) => {
            const s = statutDe(v);
            const perdu = signalPerdu(v);
            return (
              <div key={v.id} className={'vehicule' + (perdu ? ' perdu' : '')} style={{ '--c': s.couleur }}>
                <div className="vehicule-tete">
                  <button className="vehicule-nom" onClick={() => centrerSur(v)}>
                    {v.nom}
                  </button>
                  <span className="pastille">{s.libelle}</span>
                </div>
                <div className={'vehicule-info' + (perdu && v.derniere_position ? ' alerte' : '')}>
                  {perdu && v.derniere_position ? '⚠ Signal perdu — ' : ''}
                  {ilYa(v.derniere_position)}
                </div>
                <div className="statuts">
                  {Object.entries(STATUTS).map(([cle, st]) => (
                    <button
                      key={cle}
                      style={{ '--c': st.couleur }}
                      className={v.statut_geoloc === cle ? 'actif' : ''}
                      onClick={() => changerStatut(v, cle)}
                    >
                      {st.libelle}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* ----- Carte ----- */}
        <div className="geo-carte" ref={zoneCarte} />
      </div>
    </div>
  );
}
