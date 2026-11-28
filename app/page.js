import './portail.css';

export const metadata = {
  title: 'Portail FFSS 41',
};

const OUTILS = [
  {
    titre: 'Planning',
    texte: 'Consulter le planning des DPS et des formations',
    lien: '/app',
    icone: '📅',
    public: 'Secouristes',
  },
  {
    titre: 'Espace responsables',
    texte: 'Saisir le planning, les inscriptions, les membres et les véhicules',
    lien: '/admin',
    icone: '🗂️',
    public: 'Responsables',
  },
  {
    titre: 'Formations',
    texte: 'Sessions, stagiaires, formateurs et documents de session',
    lien: 'https://gestion-formations-one.vercel.app',
    icone: '🎓',
    public: 'Formateurs',
    externe: true,
  },
  {
    titre: 'Simulateur',
    texte: 'Entraînement au commandement, du chef d’équipe au DDS',
    lien: 'https://simulateur-ffss.vercel.app',
    icone: '🧭',
    public: 'Animateurs',
    externe: true,
  },
  {
    titre: 'Géolocalisation',
    texte: 'Suivre les ambulances en temps réel sur les DPS',
    lien: 'https://geoloc-ambulances.vercel.app',
    icone: '📍',
    public: 'Responsables',
    externe: true,
  },
];

export default function Portail() {
  return (
    <div className="portail">
      <header className="portail-entete">
        <div className="portail-logo">FFSS 41</div>
        <h1>Portail de l'association</h1>
        <p>Sauvetage et Secourisme — Loir-et-Cher</p>
      </header>

      <main className="portail-grille">
        {OUTILS.map((o) => (
          <a
            key={o.titre}
            href={o.lien}
            className="portail-carte"
            {...(o.externe ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            <span className="portail-icone">{o.icone}</span>
            <span className="portail-titre">{o.titre}</span>
            <span className="portail-texte">{o.texte}</span>
            <span className="portail-pied">
              <span className="portail-public">{o.public}</span>
              {o.externe && <span className="portail-externe">Site séparé pour l'instant ↗</span>}
            </span>
          </a>
        ))}
      </main>

      <footer className="portail-bas">FFSS 41 · Outils internes de l'association</footer>
    </div>
  );
}
