import Link from "next/link";

/**
 * Subtle "Developed by FYVOREX" footer credit.
 * Pure markup (no hooks) so it can render inside server or client trees.
 */
export default function FyvorexBadge() {
  return (
    <p className="w-full select-none text-center text-xs text-gray-400">
      Developed by{" "}
      <Link
        href="https://www.fyvorex.com"
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold tracking-wider text-gray-600 transition-colors hover:text-pink-600"
      >
        FYVOREX
      </Link>
    </p>
  );
}
