interface AuthBrandHeaderProps {
  title: string;
  subtitle: string;
}

export function AuthBrandHeader({ title, subtitle }: AuthBrandHeaderProps) {
  return (
    <header className="flex flex-col items-center text-center mb-8">
      <div className="mb-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-sm shadow-rose-500/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="ilaiyaah logo"
          className="h-full w-full object-cover"
        />
      </div>
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-500 dark:text-rose-400 mb-2">
        ilaiyaah
      </span>
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-xs">
        {subtitle}
      </p>
    </header>
  );
}
