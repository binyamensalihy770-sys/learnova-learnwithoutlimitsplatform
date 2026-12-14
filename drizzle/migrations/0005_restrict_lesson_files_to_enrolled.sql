DROP POLICY IF EXISTS "lesson files public read" ON storage.objects;
DROP POLICY IF EXISTS "lesson files authenticated read" ON storage.objects;
CREATE POLICY "lesson files enrolled read" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'lesson-files' AND (
    (SELECT public.can_manage_curriculum((SELECT auth.uid())))
    OR EXISTS (
      SELECT 1 FROM public.learning_resources r
      JOIN public.lessons l ON l.id = r.lesson_id
      JOIN public.topics t ON t.id = l.topic_id
      JOIN public.units u ON u.id = t.unit_id
      JOIN public.course_enrollments e ON e.course_id = u.course_id
      WHERE r.storage_key = objects.name
        AND l.status = 'published'
        AND e.student_user_id = (SELECT auth.uid())
    )
  )
);