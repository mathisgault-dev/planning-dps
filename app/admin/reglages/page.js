'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import '../commun.css';

export default function Reglages() {
  const [codeActuel, setCodeActuel] = useState('');
  const [nouveauCode, setNouveauCode] = useState('');
  const [afficher, setAfficher] = useState(false);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);

  async function charger() {
    const { data } = await supabase
      .from('planning_parametres')
      .select('valeur')
      .eq('cle', 'code_acces')
      .maybeSingle();
    setCodeActuel(data?.valeur || '');
  }

  useEffect(() => {
    charger();
  }, []);

  async function enregistrer(e) {
    e.preventDefault();
    setMessage('');
    setErreur('');

    const code = nouveauCode.trim();
    if (code.length < 4) {
      setErreur('Le code doit faire au moins 4 caractères.');
      return;
    }

    const ok = window.confirm(
      `Changer le code d'accès en « ${code} » ?\n\n` +
        'Les secouristes devront taper ce nouveau code à leur prochaine connexion. ' +
        'Pense à le leur communiquer.'
    );
    if (!ok) return;

    setEnregistrement(true);
    const { error } = await supabase
      .from('planning_parametres')
      .upsert({ cle: 'code_acces', valeur: code });
    setEnregistrement(false);

    if (error) {
      setErreur('Erreur : ' + error.message);
      return;
    }

    setNouveauCode('');
    setMessage('✅ Code d\'accès modifié.');
    charger();
  }

  return (
    <div>
      <div className="barre-outils">
        <h1>Réglages</h1>
      </div>

      <div className="fenetre" style={{ maxWidth: 560 }}>
        <h2>Code d'accès des secouristes</h2>
        <p>
          C'est le code commun que les secouristes tapent dans l'appli, avec leur numéro de
          téléphone. Seuls les numéros enregistrés dans <strong>Membres</strong> (et non bloqués)
          peuvent entrer.
        </p>

        <p>
          Code actuel :{' '}
          <strong style={{ fontSize: '1.2rem', letterSpacing: 1 }}>
            {afficher ? codeActuel : '••••••'}
          </strong>{' '}
          <button type="button" className="btn petit gris" onClick={() => setAfficher(!afficher)}>
            {afficher ? 'Masquer' : 'Afficher'}
          </button>
        </p>

        <form onSubmit={enregistrer}>
          <div className="champ">
            <label>Nouveau code</label>
            <input
              value={nouveauCode}
              onChange={(e) => setNouveauCode(e.target.value)}
              placeholder="ex : SECOURS2027"
            />
          </div>

          {erreur && <div className="message-erreur">{erreur}</div>}
          {message && <div style={{ color: 'var(--vert)', fontWeight: 600, marginTop: 12 }}>{message}</div>}

          <div className="boutons-fenetre">
            <button type="submit" className="btn" disabled={enregistrement}>
              {enregistrement ? 'Enregistrement…' : 'Changer le code'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
