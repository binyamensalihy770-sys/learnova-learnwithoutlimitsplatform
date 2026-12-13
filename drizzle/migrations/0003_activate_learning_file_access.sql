-- Pending activation: storage creation and this change were blocked by a database service failure.
-- Create private lesson-files and homework-files buckets through the Storage API first.
-- Both buckets allow files up to 50 MB; lesson-files accepts PDF/MP4/WebM,
-- homework-files also accepts JPEG/PNG.
create policy "lesson files public read" on storage.objects for select to anon
using (bucket_id='lesson-files' and exists (select 1 from public.learning_resources r join public.lessons l on l.id=r.lesson_id where r.storage_key=name and l.status='published'));
create policy "lesson files authenticated read" on storage.objects for select to authenticated
using (bucket_id='lesson-files' and ((select public.can_manage_curriculum((select auth.uid()))) or exists (select 1 from public.learning_resources r join public.lessons l on l.id=r.lesson_id where r.storage_key=name and l.status='published')));
create policy "lesson files upload" on storage.objects for insert to authenticated
with check (bucket_id='lesson-files' and (select public.can_manage_curriculum((select auth.uid()))));
create policy "lesson files remove" on storage.objects for delete to authenticated
using (bucket_id='lesson-files' and (select public.can_manage_curriculum((select auth.uid()))));
create policy "homework files read" on storage.objects for select to authenticated
using (bucket_id='homework-files' and ((storage.foldername(name))[1]=(select auth.uid())::text or (select public.is_staff((select auth.uid())))));
create policy "homework files upload" on storage.objects for insert to authenticated
with check (bucket_id='homework-files' and (storage.foldername(name))[1]=(select auth.uid())::text
and (storage.foldername(name))[2] in (select id::text from public.assignments where status='published' and course_id in (select course_id from public.course_enrollments where student_user_id=(select auth.uid())))
and not exists (select 1 from public.assignment_submissions s where s.assignment_id::text=(storage.foldername(name))[2] and s.student_user_id=(select auth.uid()) and s.status in ('graded','returned')));
create policy "homework files remove" on storage.objects for delete to authenticated
using (bucket_id='homework-files' and (storage.foldername(name))[1]=(select auth.uid())::text
and not exists (select 1 from public.assignment_submissions s where s.assignment_id::text=(storage.foldername(name))[2] and s.student_user_id=(select auth.uid()) and s.status in ('graded','returned')));
