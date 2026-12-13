-- Supabase recommends keeping extension-owned objects out of public.
ALTER EXTENSION btree_gist SET SCHEMA extensions;
