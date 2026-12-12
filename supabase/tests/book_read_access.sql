-- Read-only regression checks. Every result must be true.
-- Keep exact expected predicates: additional permissive policies fail these checks.
WITH policies AS (
  SELECT schemaname, tablename, roles, cmd,
    regexp_replace(qual, '\s+', ' ', 'g') AS predicate
  FROM pg_policies
)
SELECT
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.books'::regclass) AS books_protected,
  (SELECT count(*) = 1 AND bool_and(roles = ARRAY['anon']::name[] AND predicate = '(hidden = false)')
   FROM policies WHERE schemaname = 'public' AND tablename = 'books' AND cmd IN ('SELECT', 'ALL') AND roles && ARRAY['public', 'anon']::name[]) AS anonymous_hidden_books_blocked,
  (SELECT count(*) = 1 AND bool_and(roles = ARRAY['authenticated']::name[] AND predicate = '((hidden = false) OR ( SELECT has_role(( SELECT auth.uid() AS uid), ''admin''::app_role) AS has_role))')
   FROM policies WHERE schemaname = 'public' AND tablename = 'books' AND cmd IN ('SELECT', 'ALL') AND roles && ARRAY['public', 'authenticated']::name[]) AS administrator_drafts_preserved,
  (SELECT count(*) = 0 FROM policies WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd IN ('SELECT', 'ALL') AND roles && ARRAY['public', 'anon']::name[]) AS anonymous_storage_blocked,
  (SELECT count(*) = 1 AND bool_and(roles = ARRAY['authenticated']::name[] AND predicate = '((bucket_id = ''book-images''::text) AND ( SELECT has_role(( SELECT auth.uid() AS uid), ''admin''::app_role) AS has_role))')
   FROM policies WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd IN ('SELECT', 'ALL') AND roles && ARRAY['public', 'authenticated']::name[]) AS storage_requires_administrator;