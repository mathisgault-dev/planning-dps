import { createClient } from '@supabase/supabase-js';

// Client "public" : utilisé par les responsables connectés
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// Client "serveur" : utilisé UNIQUEMENT côté serveur (jamais dans le navigateur)
// pour vérifier le code + téléphone des secouristes
export function supabaseServeur() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
}
