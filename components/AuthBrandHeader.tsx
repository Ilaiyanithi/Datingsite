import { Heart } from "lucide-react";

interface AuthBrandHeaderProps {
  title: string;
  subtitle: string;
}

export function AuthBrandHeader({ title, subtitle }: AuthBrandHeaderProps) {
  return (
    <header className="flex flex-col items-center text-center mb-8">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-500/25">
        <Heart className="h-6 w-6 fill-current" aria-hidden="true" />
      </div>
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-500 dark:text-rose-400 mb-2">
        Spark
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
