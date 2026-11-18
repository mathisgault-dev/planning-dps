'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function TableauDeBord() {
  const [chiffres, setChiffres] = useState({ membres: '…', evenements: '…', vehicules: '…' });

  useEffect(() => {
    async function charger() {
      const aujourdhui = new Date().toISOString().slice(0, 10);

      const [membres, evenements, vehicules] = await Promise.all([
        supabase.from('planning_membres').select('*', { count: 'exact', head: true }),
        supabase
          .from('planning_evenements')
          .select('*', { count: 'exact', head: true })
          .gte('date_debut', aujourdhui),
        supabase
          .from('planning_vehicules')
          .select('*', { count: 'exact', head: true })
          .eq('actif', true),
      ]);

      setChiffres({
        membres: membres.count ?? 0,
        evenements: evenements.count ?? 0,
        vehicules: vehicules.count ?? 0,
      });
    }
    charger();
  }, []);

  return (
    <div>
      <h1>Bonjour 👋</h1>
      <p>Bienvenue dans l'espace responsables du planning.</p>

      <div className="tuiles">
        <a className="tuile" href="/admin/planning">
          <div className="chiffre">{chiffres.evenements}</div>
          <div className="legende">Événements à venir</div>
        </a>

        <a className="tuile" href="/admin/membres">
          <div className="chiffre">{chiffres.membres}</div>
          <div className="legende">Membres enregistrés</div>
        </a>

        <a className="tuile" href="/admin/vehicules">
          <div className="chiffre">{chiffres.vehicules}</div>
          <div className="legende">Véhicules actifs</div>
        </a>
      </div>
    </div>
  );
}
