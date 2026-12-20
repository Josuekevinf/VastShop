ALTER POLICY "categories anon read" ON public.categories USING (is_active);
ALTER POLICY "categories auth read" ON public.categories
  USING (is_active OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

ALTER POLICY "sectors anon read" ON public.sectors USING (is_active);
ALTER POLICY "sectors auth read" ON public.sectors
  USING (is_active OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

ALTER POLICY "profiles public read" ON public.profiles
  USING (NOT is_banned AND NOT is_suspended);
ALTER POLICY "profiles auth read" ON public.profiles
  USING (
    (NOT is_banned AND NOT is_suspended)
    OR id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );
