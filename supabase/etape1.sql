-- =========================================================
-- PLANNING DPS & FORMATIONS FFSS 41 - Création des tables
-- =========================================================

-- 1) Les membres (secouristes, chefs d'équipe, infirmiers...)
create table planning_membres (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  prenom text not null,
  telephone text not null unique
    check (telephone ~ '^0[1-9][0-9]{8}$'),        -- format 0612345678
  qualification text not null default 'PSE1'
    check (qualification in ('PSC','PSE1','PSE2','CH_EQ','INF','MEDECIN','STAGIAIRE')),
  conducteur boolean not null default false,
  formateur boolean not null default false,
  mineur boolean not null default false,
  bloque boolean not null default false,             -- true = accès à l'appli refusé
  created_at timestamptz not null default now()
);

-- 2) Les véhicules
create table planning_vehicules (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique,                          -- ex : VPSP 13
  type text,                                         -- ex : Ambulance, VL, Remorque
  actif boolean not null default true
);

-- 3) Les événements (DPS, formations, astreintes...)
create table planning_evenements (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'DPS'
    check (type in ('DPS','FORMATION','ASTREINTE','REUNION','JURY','RENFORT','AUTRE')),
  titre text not null,                               -- ex : Marathon Perche V.
  lieu text,                                         -- ex : NAVEIL 41
  lieu_precis text,                                  -- ex : Salle des fêtes de Naveil
  date_debut date not null,
  date_fin date,                                     -- rempli seulement si plusieurs jours
  heure_debut time,
  heure_fin time,
  infos text,                                        -- départ garage, RDV, briefing...
  tenue text,                                        -- ex : Polo Casquette Pantalon Rangers
  participants_externes text,                        -- ex : AAJB Natation, Habitants St D.
  statut text not null default 'EN_ATTENTE'
    check (statut in ('CONFIRME','EN_ATTENTE','ANNULE','REPORTE')),
  convocation_envoyee boolean not null default false,
  message_rdv boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (date_fin is null or date_fin >= date_debut)
);

-- 4) Qui est inscrit sur quel événement
create table planning_affectations (
  id uuid primary key default gen_random_uuid(),
  evenement_id uuid not null references planning_evenements(id) on delete cascade,
  membre_id uuid not null references planning_membres(id) on delete cascade,
  role text,                                         -- ex : CH_EQ, PSE2, CONDU, FORMATEUR
  fonction text,                                     -- ex : Resp. Dispositif, Chef PMA
  equipe int,                                        -- numéro d'équipe (1, 2, 3...)
  statut_presence text not null default 'INSCRIT'
    check (statut_presence in ('INSCRIT','EXCUSE','ABSENT','EN_ATTENTE')),
  unique (evenement_id, membre_id)
);

-- 5) Quels véhicules partent sur quel événement
create table planning_evenement_vehicules (
  evenement_id uuid not null references planning_evenements(id) on delete cascade,
  vehicule_id uuid not null references planning_vehicules(id) on delete cascade,
  primary key (evenement_id, vehicule_id)
);

-- 6) Les responsables (ceux qui peuvent modifier le planning)
create table planning_responsables (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- 7) Les réglages (dont le code commun de l'association)
create table planning_parametres (
  cle text primary key,
  valeur text not null
);

-- Index pour que l'affichage par mois soit rapide
create index on planning_evenements (date_debut);
create index on planning_affectations (evenement_id);
create index on planning_affectations (membre_id);

-- =========================================================
-- SÉCURITÉ : seuls les responsables peuvent lire/modifier
-- (les secouristes passeront par le site, jamais en direct)
-- =========================================================

create or replace function planning_est_responsable()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from planning_responsables where user_id = auth.uid());
$$;

alter table planning_membres             enable row level security;
alter table planning_vehicules           enable row level security;
alter table planning_evenements          enable row level security;
alter table planning_affectations        enable row level security;
alter table planning_evenement_vehicules enable row level security;
alter table planning_responsables        enable row level security;
alter table planning_parametres          enable row level security;

create policy "responsables" on planning_membres for all to authenticated
  using (planning_est_responsable()) with check (planning_est_responsable());
create policy "responsables" on planning_vehicules for all to authenticated
  using (planning_est_responsable()) with check (planning_est_responsable());
create policy "responsables" on planning_evenements for all to authenticated
  using (planning_est_responsable()) with check (planning_est_responsable());
create policy "responsables" on planning_affectations for all to authenticated
  using (planning_est_responsable()) with check (planning_est_responsable());
create policy "responsables" on planning_evenement_vehicules for all to authenticated
  using (planning_est_responsable()) with check (planning_est_responsable());
create policy "responsables" on planning_parametres for all to authenticated
  using (planning_est_responsable()) with check (planning_est_responsable());
create policy "moi" on planning_responsables for select to authenticated
  using (user_id = auth.uid());

-- Mise à jour automatique de la date de modification
create or replace function planning_maj_date()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger planning_evenements_maj
  before update on planning_evenements
  for each row execute function planning_maj_date();

-- =========================================================
-- DONNÉES DE DÉPART
-- =========================================================

insert into planning_parametres (cle, valeur) values ('code_acces', 'FFSS41');

insert into planning_vehicules (nom, type) values
  ('VPSP 12', 'Ambulance'),
  ('VPSP 13', 'Ambulance'),
  ('VPSP 14', 'Ambulance'),
  ('VPSP 15', 'Ambulance'),
  ('VLTT 41', 'Véhicule léger tout-terrain'),
  ('VLC 41',  'Véhicule léger de commandement'),
  ('VPL 41',  'Véhicule de transport de lots'),
  ('VPS TT',  'Remorque'),
  ('RTM',     'Remorque'),
  ('RTQ',     'Remorque');
