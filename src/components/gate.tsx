import { logoUrl } from "@/lib/format";
/** Frame for signed-out pages. */
export const Gate = ({ title, sub, children, logo, name = "ONE47" }: { title: string; sub?: React.ReactNode; children?: React.ReactNode; logo?: string | null; name?: string }) => (
  <main className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
    <div className="on-navy relative flex flex-col justify-between overflow-hidden bg-navy p-6 text-white sm:p-10 lg:p-14">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoUrl(logo) ?? "/brand/logo-one47.png"} alt={name} className="h-10 w-fit max-w-48 object-contain object-left lg:h-12" />
      <div aria-hidden className="my-10 hidden lg:block"><div className="relative grid gap-9 py-4"><span className="absolute inset-y-0 left-[62%] w-0.5 bg-lime" />{[[4, 74, 58], [22, 92, 38], [0, 62, 100], [40, 100, 30]].map(([a, b, p], i) => <div key={i} className="relative h-1"><div className="absolute h-1 rounded-full bg-white/15" style={{ left: `${a}%`, width: `${b - a}%` }}><div className="h-1 rounded-full bg-sky" style={{ width: `${p}%` }} /></div>{[0.3, 0.62, 1].map((k) => { const x = a + (b - a) * k; return <span key={k} className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 ${x <= 62 ? "border-lime bg-lime" : "border-white bg-navy"}`} style={{ left: `${x}%` }} />; })}</div>)}</div></div>
      <p className="hidden max-w-[22ch] font-display text-3xl font-semibold leading-tight lg:block">See exactly where your work stands today.</p>
    </div>
    <div className="grid content-start justify-items-center bg-white px-5 py-10 sm:px-10 lg:content-center"><div className="w-full max-w-md"><h1 className="text-3xl">{title}</h1>{sub && <p className="mt-2 text-muted">{sub}</p>}<div className="mt-7">{children}</div></div></div>
  </main>
);
