interface AuthBrandHeaderProps {
  title: string;
  subtitle: string;
}

export function AuthBrandHeader({ title, subtitle }: AuthBrandHeaderProps) {
  return (
    <header className="flex flex-col items-center text-center mb-8">
      {/* Wordmark logo */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="ilaiyaah"
        className="h-11 w-auto mx-auto object-contain mb-4"
      />
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-xs">
        {subtitle}
      </p>
    </header>
  );
}
