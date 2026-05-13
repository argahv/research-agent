export default function DatasetsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="mb-7">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-clay-muted">Datasets</p>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-clay-text sm:text-3xl">
          Saved datasets
        </h1>
      </div>
      <div className="rounded-[20px] border border-dashed border-[#d8d5cc] bg-white/50 p-12 text-center">
        <p className="text-sm font-medium text-clay-muted">Dataset management — coming soon.</p>
        <p className="mt-1 text-xs text-clay-muted">Save research outputs as reusable datasets for downstream analysis.</p>
      </div>
    </div>
  );
}
