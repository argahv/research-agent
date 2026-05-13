export function ClayBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-clay-canvas"
    >
      <div className="absolute -left-24 top-16 h-96 w-96 rounded-full bg-clay-primary/12 blur-[80px] clay-blob-motion clay-blob-motion--1" />
      <div className="absolute right-[-8rem] top-1/3 h-[28rem] w-[28rem] rounded-full bg-clay-accent/14 blur-[90px] clay-blob-motion clay-blob-motion--2" />
      <div className="absolute bottom-[-6rem] left-1/4 h-[22rem] w-[22rem] rounded-full bg-clay-emerald/9 blur-[72px] clay-blob-motion clay-blob-motion--3" />
      <div className="absolute bottom-24 right-1/3 h-72 w-72 rounded-full bg-clay-recessed/70 blur-[64px] clay-blob-motion clay-blob-motion--4" />
    </div>
  );
}
