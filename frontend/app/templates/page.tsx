export default function TemplatesPage() {
  const builtIn = [
    { id: "market_brief", name: "General Market Brief", desc: "Overview of market size, players, and trends." },
    { id: "investment_memo", name: "Investment Memo (thin)", desc: "Concise investment thesis with bull/bear/base scenarios." },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="mb-7">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-clay-muted">Templates</p>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-clay-text sm:text-3xl">
          Report templates
        </h1>
        <p className="mt-2 text-sm text-clay-muted">Structured scaffolds for consistent, grounded research outputs.</p>
      </div>

      <div className="flex flex-col gap-3">
        {builtIn.map((t) => (
          <div key={t.id} className="flex items-start justify-between gap-4 rounded-[16px] border border-[#e5e2d8] bg-white/80 px-5 py-4 shadow-[0_1px_3px_rgb(38_37_30/_0.05)]">
            <div>
              <p className="font-semibold text-clay-text">{t.name}</p>
              <p className="mt-0.5 text-sm text-clay-muted">{t.desc}</p>
              <p className="mt-1 font-mono text-[10px] text-clay-muted">{t.id}</p>
            </div>
            <span className="shrink-0 rounded-full border border-clay-emerald/40 bg-clay-emerald/8 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-clay-emerald">
              Active
            </span>
          </div>
        ))}
        <div className="rounded-[16px] border border-dashed border-[#d8d5cc] bg-white/50 p-8 text-center">
          <p className="text-sm font-medium text-clay-muted">Custom templates — coming soon.</p>
        </div>
      </div>
    </div>
  );
}
