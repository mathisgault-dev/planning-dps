import { supabaseServeur } from '../lib/supabase';

export const dynamic = 'force-dynamic';

export default async function Accueil() {
  // Petit test : on compte les véhicules pour vérifier que Supabase répond
  let etat = '';
  try {
    const { count, error } = await supabaseServeur()
      .from('planning_vehicules')
      .select('*', { count: 'exact', head: true });
    etat = error
      ? '❌ Base de données : ' + error.message
      : `✅ Base de données connectée (${count} véhicules)`;
  } catch (e) {
    etat = '❌ Base de données : ' + e.message;
  }

  return (
    <main className="accueil">
      <h1>Planning FFSS 41</h1>
      <p>DPS et formations</p>

      <div className="boutons">
        <a className="bouton" href="/app">Je suis secouriste</a>
        <a className="bouton rouge" href="/admin">Espace responsables</a>
      </div>

      <div className="etat">{etat}</div>
    </main>
  );
}
