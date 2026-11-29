'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { accesPlanning, estAdmin } from '../../lib/comptes';
import './admin.css';

const MENU = [
  { lien: '/admin', titre: 'Accueil' },
  { lien: '/admin/planning', titre: 'Planning' },
  { lien: '/admin/membres', titre: 'Membres' },
  { lien: '/admin/vehicules', titre: 'Véhicules' },
  { lien: '/admin/geoloc', titre: 'Géolocalisation' },
  { lien: '/admin/reglages', titre: 'Réglages' },
];

// Visible seulement pour les administrateurs
const MENU_ADMIN = [{ lien: '/admin/responsables', titre: 'Responsables' }];

export default function AdminLayout({ children }) {
  // chargement | deconnecte | refuse | ok
  const [etat, setEtat] = useState('chargement');
  const [admin, setAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [motdepasse, setMotdepasse] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const chemin = usePathname();

  // Vérifie que la personne connectée a le rôle Responsable planning ou Administrateur
  async function verifier(session) {
    if (!session) {
      setEtat('deconnecte');
      return;
    }
    const { data, error } = await supabase
      .from('planning_responsables')
      .select('user_id, roles')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (error || !data || !accesPlanning(data.roles)) {
      setEtat('refuse');
      return;
    }
    setAdmin(estAdmin(data.roles));
    setEtat('ok');
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => verifier(data.session));

    const { data: ecoute } = supabase.auth.onAuthStateChange((_evenement, session) => {
      // petit délai conseillé par Supabase pour éviter un blocage
      setTimeout(() => verifier(session), 0);
    });

    return () => ecoute.subscription.unsubscribe();
  }, []);

  async function connexion(e) {
    e.preventDefault();
    setErreur('');
    setEnCours(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: motdepasse,
    });
    setEnCours(false);
    if (error) setErreur('Email ou mot de passe incorrect.');
  }

  async function deconnexion() {
    await supabase.auth.signOut();
  }

  // ----- Écrans -----

  if (etat === 'chargement') {
    return <div className="admin-centre">Chargement…</div>;
  }

  if (etat === 'deconnecte') {
    return (
      <div className="admin-centre">
        <form className="carte-connexion" onSubmit={connexion}>
          <h1>Espace responsables</h1>
          <p>Planning FFSS 41</p>

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <label htmlFor="mdp">Mot de passe</label>
          <input
            id="mdp"
            type="password"
            value={motdepasse}
            onChange={(e) => setMotdepasse(e.target.value)}
            required
            autoComplete="current-password"
          />

          <button className="bouton" type="submit" disabled={enCours}>
            {enCours ? 'Connexion…' : 'Se connecter'}
          </button>

          {erreur && <div className="erreur">{erreur}</div>}

          <p style={{ marginTop: 16 }}>
            <a href="/">← Retour au portail FFSS 41</a>
          </p>
        </form>
      </div>
    );
  }

  if (etat === 'refuse') {
    return (
      <div className="admin-centre">
        <div className="carte-connexion">
          <h1>Accès refusé</h1>
          <p>Ce compte n'a pas le rôle « Responsable planning ».</p>
          <button className="bouton rouge" onClick={deconnexion}>
            Se déconnecter
          </button>
          <p style={{ marginTop: 16 }}>
            <a href="/">← Retour au portail FFSS 41</a>
          </p>
        </div>
      </div>
    );
  }

  const menu = admin ? [...MENU, ...MENU_ADMIN] : MENU;

  return (
    <div>
      <header className="admin-entete">
        <a href="/" style={{ color: 'inherit', textDecoration: 'none', opacity: 0.8 }} title="Portail FFSS 41">
          ← Portail
        </a>
        <strong>Planning FFSS 41</strong>

        <nav className="admin-menu">
          {menu.map((m) => (
            <a key={m.lien} href={m.lien} className={chemin === m.lien ? 'actif' : ''}>
              {m.titre}
            </a>
          ))}
        </nav>

        <button className="bouton-deconnexion" onClick={deconnexion}>
          Déconnexion
        </button>
      </header>

      <main className="admin-contenu">{children}</main>
    </div>
  );
}
