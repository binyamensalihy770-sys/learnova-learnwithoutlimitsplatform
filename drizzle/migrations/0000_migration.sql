
create type public.app_role as enum ('student','teacher','administrator','management','academic_staff','student_support');
create type public.publish_status as enum ('draft','published','archived');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  given_name text not null default '',
  family_name text not null default '',
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.can_manage_curriculum(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('academic_staff','administrator'))
$$;
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role <> 'student')
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.can_manage_curriculum(uuid) from public, anon;
revoke execute on function public.is_staff(uuid) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.can_manage_curriculum(uuid) to authenticated, service_role;
grant execute on function public.is_staff(uuid) to authenticated, service_role;

create policy "Read own or staff reads profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles for update to authenticated using (id = (select auth.uid()));
create policy "Read own roles or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'administrator')));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, given_name, family_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'given_name',''), coalesce(new.raw_user_meta_data->>'family_name',''));
  insert into public.user_roles (user_id, role) values (new.id, 'student');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- Curriculum
create table public.grade_levels (
  id uuid primary key default gen_random_uuid(), code text not null unique, display_name text not null,
  position int not null default 0, is_active boolean not null default true, created_at timestamptz not null default now());
create table public.subjects (
  id uuid primary key default gen_random_uuid(), code text not null unique, display_name text not null,
  description text, icon text, color text, is_active boolean not null default true, created_at timestamptz not null default now());
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  grade_level_id uuid not null references public.grade_levels(id) on delete restrict,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  slug text not null unique, code text not null, title text not null, description text,
  status public.publish_status not null default 'draft', published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index courses_grade_idx on public.courses(grade_level_id);
create index courses_subject_idx on public.courses(subject_id);
create table public.units (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  position int not null default 0, title text not null, description text, created_at timestamptz not null default now());
create index units_course_idx on public.units(course_id, position);
create table public.topics (
  id uuid primary key default gen_random_uuid(), unit_id uuid not null references public.units(id) on delete cascade,
  position int not null default 0, title text not null, description text, created_at timestamptz not null default now());
create index topics_unit_idx on public.topics(unit_id, position);
create table public.lessons (
  id uuid primary key default gen_random_uuid(), topic_id uuid not null references public.topics(id) on delete cascade,
  position int not null default 0, title text not null, lesson_type text not null default 'Reading', summary text,
  objectives jsonb not null default '[]'::jsonb, sections jsonb not null default '[]'::jsonb, examples jsonb not null default '[]'::jsonb,
  estimated_minutes int, status public.publish_status not null default 'draft', published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index lessons_topic_idx on public.lessons(topic_id, position);
create table public.learning_resources (
  id uuid primary key default gen_random_uuid(), lesson_id uuid not null references public.lessons(id) on delete cascade,
  position int not null default 0, resource_type text not null, title text not null, description text,
  external_url text, storage_key text, created_at timestamptz not null default now());
create index resources_lesson_idx on public.learning_resources(lesson_id, position);
create trigger courses_updated before update on public.courses for each row execute function public.set_updated_at();
create trigger lessons_updated before update on public.lessons for each row execute function public.set_updated_at();

grant select on public.grade_levels, public.subjects, public.courses, public.units, public.topics, public.lessons, public.learning_resources to anon;
grant select, insert, update, delete on public.grade_levels, public.subjects, public.courses, public.units, public.topics, public.lessons, public.learning_resources to authenticated;
grant all on public.grade_levels, public.subjects, public.courses, public.units, public.topics, public.lessons, public.learning_resources to service_role;
alter table public.grade_levels enable row level security;
alter table public.subjects enable row level security;
alter table public.courses enable row level security;
alter table public.units enable row level security;
alter table public.topics enable row level security;
alter table public.lessons enable row level security;
alter table public.learning_resources enable row level security;

-- public reads
create policy "anon read grades" on public.grade_levels for select to anon using (is_active);
create policy "auth read grades" on public.grade_levels for select to authenticated using (is_active or (select public.can_manage_curriculum((select auth.uid()))));
create policy "anon read subjects" on public.subjects for select to anon using (is_active);
create policy "auth read subjects" on public.subjects for select to authenticated using (is_active or (select public.can_manage_curriculum((select auth.uid()))));
create policy "anon read courses" on public.courses for select to anon using (status = 'published');
create policy "auth read courses" on public.courses for select to authenticated using (status = 'published' or (select public.is_staff((select auth.uid()))));
create policy "anon read units" on public.units for select to anon using (course_id in (select id from public.courses where status='published'));
create policy "auth read units" on public.units for select to authenticated using (true);
create policy "anon read topics" on public.topics for select to anon using (true);
create policy "auth read topics" on public.topics for select to authenticated using (true);
create policy "anon read lessons" on public.lessons for select to anon using (status = 'published');
create policy "auth read lessons" on public.lessons for select to authenticated using (status = 'published' or (select public.is_staff((select auth.uid()))));
create policy "anon read resources" on public.learning_resources for select to anon using (lesson_id in (select id from public.lessons where status='published'));
create policy "auth read resources" on public.learning_resources for select to authenticated using (lesson_id in (select id from public.lessons where status='published') or (select public.is_staff((select auth.uid()))));
-- manager writes
do $$ declare t text; begin
  foreach t in array array['grade_levels','subjects','courses','units','topics','lessons','learning_resources'] loop
    execute format('create policy "managers insert %1$s" on public.%1$I for insert to authenticated with check ((select public.can_manage_curriculum((select auth.uid()))))', t);
    execute format('create policy "managers update %1$s" on public.%1$I for update to authenticated using ((select public.can_manage_curriculum((select auth.uid()))))', t);
    execute format('create policy "managers delete %1$s" on public.%1$I for delete to authenticated using ((select public.can_manage_curriculum((select auth.uid()))))', t);
  end loop; end $$;

-- Learning progress
create table public.course_enrollments (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed','withdrawn','suspended')),
  enrolled_at timestamptz not null default now(), completed_at timestamptz, unique(course_id, student_user_id));
create index enrollments_student_idx on public.course_enrollments(student_user_id);
create table public.lesson_completions (
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(), primary key(student_user_id, lesson_id));
create index completions_lesson_idx on public.lesson_completions(lesson_id);
create table public.certificates (
  id uuid primary key default gen_random_uuid(), certificate_code text not null unique,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  issued_at timestamptz not null default now(), unique(student_user_id, course_id));
create index certificates_course_idx on public.certificates(course_id);
grant select, insert, update, delete on public.course_enrollments, public.lesson_completions to authenticated;
grant select on public.certificates to authenticated;
grant all on public.course_enrollments, public.lesson_completions, public.certificates to service_role;
alter table public.course_enrollments enable row level security;
alter table public.lesson_completions enable row level security;
alter table public.certificates enable row level security;
create policy "read enrollments" on public.course_enrollments for select to authenticated using (student_user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "self enroll" on public.course_enrollments for insert to authenticated with check (student_user_id = (select auth.uid()) and course_id in (select id from public.courses where status='published'));
create policy "self update enrollment" on public.course_enrollments for update to authenticated using (student_user_id = (select auth.uid()));
create policy "self delete enrollment" on public.course_enrollments for delete to authenticated using (student_user_id = (select auth.uid()));
create policy "read completions" on public.lesson_completions for select to authenticated using (student_user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "self complete" on public.lesson_completions for insert to authenticated with check (student_user_id = (select auth.uid()) and lesson_id in (select id from public.lessons where status='published'));
create policy "self uncomplete" on public.lesson_completions for delete to authenticated using (student_user_id = (select auth.uid()));
create policy "read certificates" on public.certificates for select to authenticated using (student_user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));

create or replace function public.issue_certificate(_course_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); total int; done int; code text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select certificate_code into code from certificates where student_user_id = uid and course_id = _course_id;
  if code is not null then return code; end if;
  select count(*) into total from lessons l join topics t on t.id=l.topic_id join units u on u.id=t.unit_id where u.course_id=_course_id and l.status='published';
  select count(*) into done from lesson_completions c join lessons l on l.id=c.lesson_id join topics t on t.id=l.topic_id join units u on u.id=t.unit_id where u.course_id=_course_id and l.status='published' and c.student_user_id=uid;
  if total = 0 or done < total then raise exception 'course not complete'; end if;
  code := 'LNV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into certificates(certificate_code, student_user_id, course_id) values (code, uid, _course_id);
  update course_enrollments set status='completed', completed_at=now() where student_user_id=uid and course_id=_course_id;
  return code;
end $$;
revoke execute on function public.issue_certificate(uuid) from public, anon;
grant execute on function public.issue_certificate(uuid) to authenticated;

create or replace function public.verify_certificate(_code text)
returns table(certificate_code text, course_title text, student_name text, issued_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.certificate_code, co.title, trim(p.given_name || ' ' || p.family_name), c.issued_at
  from certificates c join courses co on co.id=c.course_id join profiles p on p.id=c.student_user_id
  where c.certificate_code = upper(trim(_code))
$$;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- Homework
create table public.assignments (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null, created_by uuid references public.profiles(id) on delete set null,
  title text not null, instructions text not null, due_at timestamptz,
  status public.publish_status not null default 'draft', created_at timestamptz not null default now());
create index assignments_course_idx on public.assignments(course_id, due_at);
create index assignments_lesson_idx on public.assignments(lesson_id);
create index assignments_creator_idx on public.assignments(created_by);
create table public.assignment_submissions (
  id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade, answer_text text not null,
  status text not null default 'submitted' check (status in ('submitted','graded','returned')),
  submitted_at timestamptz not null default now(), grade numeric(6,2) check (grade is null or grade between 0 and 100),
  feedback text, graded_by uuid references public.profiles(id) on delete set null, graded_at timestamptz,
  unique(assignment_id, student_user_id));
create index submissions_student_idx on public.assignment_submissions(student_user_id, submitted_at desc);
create index submissions_grader_idx on public.assignment_submissions(graded_by);
grant select, insert, update, delete on public.assignments, public.assignment_submissions to authenticated;
grant all on public.assignments, public.assignment_submissions to service_role;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
create policy "read assignments" on public.assignments for select to authenticated using (
  (status='published' and course_id in (select course_id from public.course_enrollments where student_user_id=(select auth.uid())))
  or (select public.is_staff((select auth.uid()))));
create policy "teachers insert assignments" on public.assignments for insert to authenticated with check ((select public.is_staff((select auth.uid()))));
create policy "teachers update assignments" on public.assignments for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "teachers delete assignments" on public.assignments for delete to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "read submissions" on public.assignment_submissions for select to authenticated using (student_user_id=(select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "submit own" on public.assignment_submissions for insert to authenticated with check (student_user_id=(select auth.uid()) and status='submitted' and grade is null
  and assignment_id in (select id from public.assignments where status='published'));
create policy "update submissions" on public.assignment_submissions for update to authenticated using ((student_user_id=(select auth.uid()) and status='submitted') or (select public.is_staff((select auth.uid()))));

create or replace function public.guard_submission_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then
    new.grade := old.grade; new.feedback := old.feedback; new.status := old.status; new.graded_by := old.graded_by; new.graded_at := old.graded_at;
    new.submitted_at := now();
  end if;
  return new;
end $$;
create trigger submissions_guard before update on public.assignment_submissions for each row execute function public.guard_submission_update();

-- Quizzes
create table public.quizzes (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null, created_by uuid references public.profiles(id) on delete set null,
  title text not null, time_limit_minutes int check (time_limit_minutes is null or time_limit_minutes > 0),
  max_attempts int not null default 1 check (max_attempts > 0),
  status public.publish_status not null default 'draft', created_at timestamptz not null default now());
create index quizzes_course_idx on public.quizzes(course_id);
create index quizzes_lesson_idx on public.quizzes(lesson_id);
create index quizzes_creator_idx on public.quizzes(created_by);
create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(), quiz_id uuid not null references public.quizzes(id) on delete cascade,
  position int not null default 0, question_type text not null check (question_type in ('multiple_choice','short_answer')),
  prompt text not null, options jsonb not null default '[]'::jsonb, correct_answer text, points numeric(6,2) not null default 1);
create index quiz_questions_quiz_idx on public.quiz_questions(quiz_id, position);
create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(), quiz_id uuid not null references public.quizzes(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade, attempt_number int not null,
  answers jsonb not null default '{}'::jsonb, submitted_at timestamptz not null default now(),
  score numeric(7,2) not null default 0, max_score numeric(7,2) not null default 0,
  unique(quiz_id, student_user_id, attempt_number));
create index quiz_attempts_student_idx on public.quiz_attempts(student_user_id, submitted_at desc);
grant select, insert, update, delete on public.quizzes, public.quiz_questions to authenticated;
grant select on public.quiz_attempts to authenticated;
grant all on public.quizzes, public.quiz_questions, public.quiz_attempts to service_role;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
create policy "read quizzes" on public.quizzes for select to authenticated using (
  (status='published' and course_id in (select course_id from public.course_enrollments where student_user_id=(select auth.uid())))
  or (select public.is_staff((select auth.uid()))));
create policy "staff insert quizzes" on public.quizzes for insert to authenticated with check ((select public.is_staff((select auth.uid()))));
create policy "staff update quizzes" on public.quizzes for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "staff delete quizzes" on public.quizzes for delete to authenticated using ((select public.is_staff((select auth.uid()))));
-- questions (incl. answers) only for staff; students use get_quiz_questions()
create policy "staff read questions" on public.quiz_questions for select to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "staff insert questions" on public.quiz_questions for insert to authenticated with check ((select public.is_staff((select auth.uid()))));
create policy "staff update questions" on public.quiz_questions for update to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "staff delete questions" on public.quiz_questions for delete to authenticated using ((select public.is_staff((select auth.uid()))));
create policy "read attempts" on public.quiz_attempts for select to authenticated using (student_user_id=(select auth.uid()) or (select public.is_staff((select auth.uid()))));

create or replace function public.get_quiz_questions(_quiz_id uuid)
returns table(id uuid, "position" int, question_type text, prompt text, options jsonb, points numeric)
language sql stable security definer set search_path = public as $$
  select q.id, q.position, q.question_type, q.prompt, q.options, q.points from quiz_questions q
  join quizzes z on z.id=q.quiz_id
  where q.quiz_id=_quiz_id and ((z.status='published' and z.course_id in (select course_id from course_enrollments where student_user_id=auth.uid())) or public.is_staff(auth.uid()))
  order by q.position
$$;
revoke execute on function public.get_quiz_questions(uuid) from public, anon;
grant execute on function public.get_quiz_questions(uuid) to authenticated;

create or replace function public.submit_quiz(_quiz_id uuid, _answers jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); z quizzes; n int; s numeric := 0; m numeric := 0; q record; aid uuid;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into z from quizzes where id=_quiz_id and status='published';
  if not found or not exists (select 1 from course_enrollments where course_id=z.course_id and student_user_id=uid) then raise exception 'quiz not available'; end if;
  select count(*) into n from quiz_attempts where quiz_id=_quiz_id and student_user_id=uid;
  if n >= z.max_attempts then raise exception 'no attempts left'; end if;
  for q in select * from quiz_questions where quiz_id=_quiz_id loop
    m := m + q.points;
    if q.correct_answer is not null and lower(trim(coalesce(_answers->>q.id::text,''))) = lower(trim(q.correct_answer)) then s := s + q.points; end if;
  end loop;
  insert into quiz_attempts(quiz_id, student_user_id, attempt_number, answers, score, max_score)
  values (_quiz_id, uid, n+1, coalesce(_answers,'{}'::jsonb), s, m) returning id into aid;
  return aid;
end $$;
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;
