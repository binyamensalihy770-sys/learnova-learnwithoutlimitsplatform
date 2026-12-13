DROP POLICY "anon read topics" ON public.topics;
DROP POLICY "auth read topics" ON public.topics;
DROP POLICY "auth read units" ON public.units;

CREATE POLICY "anon read topics"
ON public.topics
FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1
    FROM public.units u
    JOIN public.courses c ON c.id = u.course_id
    WHERE u.id = topics.unit_id
      AND c.status = 'published'
  )
);

CREATE POLICY "auth read topics"
ON public.topics
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.units u
    JOIN public.courses c ON c.id = u.course_id
    WHERE u.id = topics.unit_id
      AND c.status = 'published'
  )
  OR (SELECT public.is_staff((SELECT auth.uid())))
);

CREATE POLICY "auth read units"
ON public.units
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.courses c
    WHERE c.id = units.course_id
      AND c.status = 'published'
  )
  OR (SELECT public.is_staff((SELECT auth.uid())))
);