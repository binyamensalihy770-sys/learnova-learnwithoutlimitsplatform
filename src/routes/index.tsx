import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowUpRight, Atom, Calculator, Dna, FlaskConical, type LucideIcon } from "lucide-react";
import { useSession } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Learnova — Learn without limits" },
      {
        name: "description",
        content:
          "A calm, structured online school for biology, chemistry, physics and mathematics, with a personal space for every student and teacher.",
      },
      { property: "og:title", content: "Learnova — Learn without limits" },
      {
        property: "og:description",
        content:
          "A calm, structured online school for biology, chemistry, physics and mathematics.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const disciplines: { code: string; name: string; detail: string; icon: LucideIcon }[] = [
  { code: "biology", name: "Biology", detail: "Life, systems and interdependence", icon: Dna },
  { code: "chemistry", name: "Chemistry", detail: "Matter, change and composition", icon: FlaskConical },
  { code: "physics", name: "Physics", detail: "Motion, energy and the natural world", icon: Atom },
  { code: "mathematics", name: "Mathematics", detail: "Patterns, proof and precise reasoning", icon: Calculator },
];

const steps = [
  ["Begin with a question", "Start from the ideas that make a subject worth studying."],
  ["Follow a clear sequence", "Move from foundations toward deeper understanding."],
  ["Make knowledge your own", "Return, reflect and connect what you have learned."],
];

function Index() {
  const { user, ready } = useSession();
  const navigate = useNavigate();

  // Signed-in visitors land in their dashboard; it resolves the role before rendering.
  useEffect(() => {
    if (ready && user) navigate({ to: "/dashboard", replace: true });
  }, [ready, user, navigate]);

  if (ready && user) {
    return (
      <div className="grid min-h-[60dvh] place-items-center" role="status">
        <span className="sr-only">Opening your dashboard</span>
        <span className="h-10 w-10 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  return (
    <>
      <section className="wrap grid items-center gap-10 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-24">
        <div className="animate-rise">
          <span className="glass inline-flex items-center gap-2 !rounded-full px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            An independent school of learning
          </span>
          <h1 className="mt-6 mb-5 text-5xl leading-[0.95] text-balance sm:text-6xl md:text-7xl">
            Learn without <em>limits.</em>
          </h1>
          <p className="max-w-md text-base leading-relaxed text-muted-foreground">
            A clear path through the sciences and mathematics, with a personal space that shows
            what to learn next.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/auth"
              search={{ mode: "register" }}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
            >
              Begin your studies
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/catalog"
              className="glass inline-flex min-h-12 items-center !rounded-full px-6 text-sm font-semibold text-foreground"
            >
              Explore the catalog
            </Link>
          </div>
        </div>

        <div
          className="relative mx-auto grid w-full max-w-md grid-cols-2 gap-3 sm:gap-4"
          aria-label="The four fields of study"
        >
          {disciplines.map((d, i) => (
            <Link
              key={d.code}
              to="/classroom/$subject"
              params={{ subject: d.code }}
              style={{ animationDelay: `${i * 80}ms` }}
              className={`glass lift animate-rise flex aspect-square flex-col justify-between p-4 sm:p-5 ${i % 2 ? "translate-y-6" : ""}`}
            >
              <d.icon className="h-7 w-7 text-primary" aria-hidden="true" />
              <span className="font-display text-xl font-semibold">{d.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap py-12 md:py-20" id="approach">
        <div className="glass p-6 sm:p-10">
          <span className="eyebrow">The Learnova method</span>
          <h2 className="mt-3 max-w-xl text-3xl text-balance sm:text-5xl">
            Structure gives curiosity <em>room.</em>
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map(([title, detail], i) => (
              <li key={title} className="rounded-2xl border border-border bg-secondary p-5">
                <span className="text-xs font-bold text-primary">Step {i + 1}</span>
                <p className="mt-2 font-display text-lg font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="wrap py-12 md:py-20" id="subjects">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl sm:text-5xl">
            Four ways to look <em>closer.</em>
          </h2>
          <Link to="/catalog" className="text-sm font-semibold text-primary hover:underline">
            View all courses
          </Link>
        </div>
        <div className="mt-8 grid gap-3">
          {disciplines.map((d) => (
            <Link
              key={d.code}
              to="/classroom/$subject"
              params={{ subject: d.code }}
              className="glass lift flex items-center gap-4 p-4 sm:p-5"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                <d.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl font-semibold">{d.name}</span>
                <span className="block text-sm text-muted-foreground">{d.detail}</span>
              </span>
              <ArrowUpRight className="h-5 w-5 text-primary" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap py-12 md:py-20">
        <div className="glass flex flex-wrap items-center justify-between gap-6 p-6 sm:p-10">
          <h2 className="text-3xl sm:text-4xl">
            Start with <em>curiosity.</em>
          </h2>
          <Link
            to="/auth"
            search={{ mode: "register" }}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
          >
            Create your account
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
