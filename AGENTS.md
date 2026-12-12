<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Learnova (migrated from code archive)
- Roles live in public.user_roles (app_role enum); RLS uses has_role / is_staff / can_manage_curriculum. Why: original RBAC, no role data on profiles.
- Quiz answers are hidden from students: students read questions via get_quiz_questions() and submit via submit_quiz() which grades server-side. Why: never expose correct_answer.
- Certificates issue only through issue_certificate() after all published lessons are complete. Why: server-enforced completion rule.
- Curriculum reads use the browser Supabase client in route loaders (public anon policies on published rows). Why: simple SSR-friendly public pages.
- Imported legacy accounts wait in legacy_user_imports; link_legacy_user() restores names/roles on first confirmed email sign-up. Why: old password hashes are not migrated.
- Store lesson media in the private lesson-files bucket, referenced by learning_resources.storage_key; authorize published readers and curriculum editors with storage policies. Why: signed URLs preserve draft privacy.
- Store homework attachments under homework-files/<student-id>/<assignment-id>; only the owner and staff may read them. Why: uploaded student work must stay private.
- Import quiz JSON through a validated staff editor and retain answer keys only in staff-readable quiz_questions. Why: uploaded quizzes must use the existing server-side grading path.
