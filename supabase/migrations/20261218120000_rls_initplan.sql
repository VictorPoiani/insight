-- Desempenho: auth.uid() calculado uma vez por consulta (e não por linha). Mesma lógica de antes.
alter policy profiles_delete_owner_or_admin on public.profiles
  using ((user_id = (select auth.uid())) or (id = (select auth.uid())) or is_insight_admin());

alter policy profiles_update_owner_or_staff on public.profiles
  using ((user_id = (select auth.uid())) or (id = (select auth.uid())) or is_insight_admin()
         or (is_insight_staff() and coalesce(role, 'user') = 'user'))
  with check ((user_id = (select auth.uid())) or (id = (select auth.uid())) or is_insight_admin()
         or (is_insight_staff() and coalesce(role, 'user') = 'user'));

alter policy donations_admin_manage on public.donations
  using (exists (select 1 from public.profiles
                 where ((profiles.user_id = (select auth.uid())) or (profiles.id = (select auth.uid())))
                   and ((profiles.role = 'admin') or (profiles.id = '96d271a9-9102-49b1-b593-9279c5dfe3f4'::uuid))));

alter policy donations_select_public on public.donations
  using ((status = 'approved')
         or (profile_id in (select profiles.id from public.profiles
                            where (profiles.user_id = (select auth.uid())) or (profiles.id = (select auth.uid()))))
         or (exists (select 1 from public.profiles
                     where ((profiles.user_id = (select auth.uid())) or (profiles.id = (select auth.uid())))
                       and ((profiles.role = 'admin') or (profiles.id = '96d271a9-9102-49b1-b593-9279c5dfe3f4'::uuid)))));

alter policy donations_user_submit_pending on public.donations
  with check ((status = 'pending')
              and (profile_id in (select profiles.id from public.profiles
                                  where (profiles.user_id = (select auth.uid())) or (profiles.id = (select auth.uid())))));

alter policy reply_likes_delete_own on public.reply_likes
  using (profile_id in (select profiles.id from public.profiles
                        where (profiles.user_id = (select auth.uid())) or (profiles.id = (select auth.uid()))));

alter policy reply_likes_insert_own on public.reply_likes
  with check (profile_id in (select profiles.id from public.profiles
                             where (profiles.user_id = (select auth.uid())) or (profiles.id = (select auth.uid()))));

alter policy profile_birthdays_select_own on public.profile_birthdays
  using ((exists (select 1 from public.profiles p
                  where p.id = profile_birthdays.profile_id
                    and ((p.user_id = (select auth.uid())) or (p.id = (select auth.uid())))))
         or is_insight_staff());
