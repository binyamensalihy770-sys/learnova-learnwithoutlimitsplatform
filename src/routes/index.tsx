import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Learnova — an education with direction" },
      { name: "description", content: "A calm, structured online school for biology, chemistry, physics and mathematics." },
      { property: "og:title", content: "Learnova — an education with direction" },
      { property: "og:description", content: "A calm, structured online school for biology, chemistry, physics and mathematics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const disciplines = [
  ["biology", "Biology", "Life, systems & interdependence"],
  ["chemistry", "Chemistry", "Matter, change & composition"],
  ["physics", "Physics", "Motion, energy & the natural world"],
  ["mathematics", "Mathematics", "Patterns, proof & precise reasoning"],
] as const;

function Index() {
  return (
    <>
      <section className="wrap grid items-center gap-14 py-16 md:grid-cols-[1.05fr_0.95fr] md:py-20">
        <div>
          <div className="eyebrow flex items-center gap-3"><span className="inline-block h-px w-7 bg-accent" />An independent school of learning</div>
          <h1 className="mt-8 mb-7 text-6xl leading-[0.86] tracking-tight md:text-8xl">
            An education<br />with <em className="text-accent">direction.</em>
          </h1>
          <p className="max-w-md text-sm leading-7 text-muted-foreground">
            Room to ask better questions. A clear path through the sciences and mathematics. Learning made deliberate, generous, and yours.
          </p>
          <div className="mt-8 mb-14 flex flex-wrap items-center gap-7">
            <Link to="/auth" search={{ mode: "register" }} className="rounded-lg bg-primary px-5 py-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
              Begin your studies ↗
            </Link>
            <Link to="/catalog" className="text-xs font-semibold text-primary hover:text-accent">Explore the catalog ↗</Link>
          </div>
          <div className="flex gap-4 border-t border-border pt-3 text-[10px] tracking-wide text-muted-foreground">
            <span className="font-bold text-accent">01 / 04</span><span>Knowledge, carefully arranged.</span>
          </div>
        </div>
        <div className="relative h-[430px] overflow-hidden rounded-xl border border-border bg-secondary" aria-label="Abstract study of intersecting orbital paths" role="img">
          <div className="eyebrow absolute top-5 left-6 text-primary">Fig. 01 <span className="ml-2 text-muted-foreground">The inquiry</span></div>
          <div className="absolute top-[48%] left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full rounded-xl border border-primary/60" />
          <div className="absolute top-[48%] left-1/2 h-40 w-96 -translate-x-1/2 -translate-y-1/2 -rotate-[34deg] rounded-full rounded-xl border border-primary/60" />
          <div className="absolute top-[48%] left-1/2 h-40 w-96 -translate-x-1/2 -translate-y-1/2 rotate-[34deg] rounded-full rounded-xl border border-primary/60" />
          <div className="absolute top-[48%] left-[5%] h-px w-[90%] bg-primary/20" />
          <div className="absolute top-[9%] left-1/2 h-[80%] w-px bg-primary/20" />
          <div className="absolute top-[30%] left-[62%] h-3 w-3 bg-accent" />
          <div className="absolute top-[62%] left-[30%] h-3 w-3 bg-accent" />
          <div className="eyebrow absolute right-6 bottom-5 left-6 flex justify-between"><span>Observe</span><span>Question</span><span>Understand</span></div>
        </div>
      </section>

      <section className="bg-primary py-20 text-primary-foreground">
        <div className="wrap">
          <span className="eyebrow text-primary-foreground/70">A school of your own</span>
          <p className="mt-6 font-serif text-3xl leading-snug md:text-5xl">
            Good learning is not a race through material.<br />It is the patient work of <em className="text-accent">seeing clearly.</em>
          </p>
        </div>
      </section>

      <section className="wrap py-20" id="approach">
        <div className="eyebrow flex gap-4"><span className="text-accent">01</span>The Learnova method</div>
        <div className="mt-8 grid gap-10 md:grid-cols-2">
          <h2 className="text-5xl leading-none">Structure gives<br />curiosity <em className="text-accent">room.</em></h2>
          <p className="text-sm leading-7 text-muted-foreground">
            Learnova brings rigorous subject learning into a calm, considered space. Each course is organized so that ideas build on one another and progress feels visible.
          </p>
        </div>
        <div className="mt-14 grid border-t border-border md:grid-cols-3">
          {[
            ["01", "Begin with a question", "Start from the ideas that make a subject worth studying."],
            ["02", "Follow a clear sequence", "Move from foundations toward deeper understanding."],
            ["03", "Make knowledge your own", "Return, reflect, and connect what you have learned."],
          ].map(([n, t, d]) => (
            <div key={n} className="border-b border-border py-8 md:border-r md:border-b-0 md:px-6 md:first:pl-0">
              <span className="text-xs font-bold text-accent">{n}</span>
              <p className="mt-3 font-semibold text-primary">{t}</p>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-secondary py-20" id="subjects">
        <div className="wrap">
          <div className="eyebrow flex gap-4"><span className="text-accent">02</span>Fields of study</div>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-5xl leading-none">Four ways to<br />look <em className="text-accent">closer.</em></h2>
            <Link to="/catalog" className="text-xs font-semibold text-primary hover:text-accent">View all courses ↗</Link>
          </div>
          <div className="mt-12 border-t border-primary/20">
            {disciplines.map(([code, name, detail], i) => (
              <Link key={code} to="/classroom/$subject" params={{ subject: code }}
                className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-primary/20 py-6 hover:text-accent md:grid-cols-[4rem_1fr_1fr_auto]">
                <span className="text-xs text-muted-foreground">0{i + 1}</span>
                <span className="font-serif text-4xl text-primary">{name}</span>
                <span className="hidden text-sm text-muted-foreground md:block">{detail}</span>
                <span className="text-primary">↗</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap flex flex-wrap items-center justify-between gap-6 py-20">
        <div>
          <div className="eyebrow">Your next chapter</div>
          <h2 className="mt-3 text-5xl">Start with <em className="text-accent">curiosity.</em></h2>
        </div>
        <Link to="/auth" search={{ mode: "register" }} className="rounded-lg bg-primary px-5 py-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
          Create your account ↗
        </Link>
      </section>
    </>
  );
}
