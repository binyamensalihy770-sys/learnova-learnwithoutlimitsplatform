# Project memory

## Product intent & audience

- E-learning platform with three role types: students, teachers, and admins/management; each role has its own dashboard/workspace.
- Student features: dashboard, course catalog, course/lesson/unit/topic pages, classroom, quizzes, certificates, progress tracking.
- Teacher features: submission grading, assignments, teaching stats.
- Admin features: platform-wide stats and recent activity overview, gated by existing role permissions.

## Brand personality & voice

- Not yet explicitly stated; product copy implies a friendly, personalized tone (e.g., time-based greetings addressing the user by name).

## Visual design & UX direction

- Refreshed design system: new color palette, layered soft backgrounds, surface/gradient utilities.
- Motion: entrance animations, animated progress bars, skeleton loaders — all with reduced-motion support for accessibility.
- Responsive/mobile: bottom navigation bar on phones, slide-down header menu, responsive layouts and heading sizes across dashboard, catalog, course, lesson, unit, topic, and classroom pages.
- Role-based post-login routing to dedicated dashboards; fallback to a welcome/role chooser for new or role-less accounts.

## Decisions, constraints & rationale

- Stack: Vite + React.
- Test suite exists (8 passing tests); build + tests are the merge-readiness gate.
- A mistyped closing tag (`</TeachingGate>` vs `</StaffGate>`) in the teaching dashboard was a recent bug — JSX component tag mismatches are a known risk area.
- Merge checklist: verify build passes, run full test suite, then confirm with a browser preview before pushing to GitHub.

## Open questions & assumptions

- Manual browser verification across phone/desktop widths and per-role sign-in flows was recommended but not yet confirmed by the user.
- Exact brand voice/tone and visual identity details beyond the design system utilities remain unspecified.