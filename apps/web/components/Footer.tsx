import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-white/60 py-6 text-xs text-slate-500 backdrop-blur dark:border-white/10 dark:bg-[#060e0f]/80 dark:text-slate-400">
      <div className="mx-auto flex max-w-[1480px] flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          <span>
            © {new Date().getFullYear()} <strong>Inkpipe</strong>. Built for 100%
            private, in-browser PDF automation.
          </span>
        </div>
        <nav className="flex flex-wrap items-center justify-center gap-4 font-semibold">
          <Link href="/features" className="hover:text-teal-600 dark:hover:text-teal-300">
            Features
          </Link>
          <Link href="/pricing" className="hover:text-teal-600 dark:hover:text-teal-300">
            Pricing
          </Link>
          <Link href="/recipes" className="hover:text-teal-600 dark:hover:text-teal-300">
            Recipes
          </Link>
          <Link href="/privacy" className="hover:text-teal-600 dark:hover:text-teal-300">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-teal-600 dark:hover:text-teal-300">
            Terms &amp; Conditions
          </Link>
          <Link href="/licenses" className="hover:text-teal-600 dark:hover:text-teal-300">
            Credits &amp; Licenses
          </Link>
        </nav>
      </div>
    </footer>
  );
}
