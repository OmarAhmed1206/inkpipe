"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "./ThemeProvider";
import {
  ShieldCheck,
  Sun,
  Moon,
  User,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { cn, formatBytes } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/studio", label: "Studio" },
  { href: "/recipes", label: "Recipes" },
  { href: "/pricing", label: "Pricing" },
];

export function Navbar({
  bytesProcessed = 0,
}: {
  bytesProcessed?: number;
  onOpenPalette?: () => void;
}) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl transition-colors dark:border-white/[0.07] dark:bg-[#050d0e]/85">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 via-teal-600 to-emerald-700 text-white shadow-md shadow-teal-500/20 transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              className="h-[17px] w-[17px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
              <path d="M14 2v5h5" />
              <path d="M8 13h8" />
              <path d="M8 17h5" />
            </svg>
          </div>
          <span className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            Inkpipe
          </span>
        </Link>

        {/* Centered Pill Navigation (Desktop) */}
        <nav className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/70 p-1 md:flex dark:border-white/[0.08] dark:bg-white/[0.04]">
          {NAV_LINKS.map((l) => {
            const active = isActive(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "relative rounded-full px-4 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "text-teal-700 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="navbar-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-teal-500/20 dark:ring-1 dark:ring-teal-400/30"
                  />
                )}
                <span className="relative z-10">{l.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            title="Everything runs inside your browser. Zero bytes are ever uploaded."
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 lg:flex dark:text-emerald-300"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>0 KB Uploaded</span>
            {bytesProcessed > 0 && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px]">
                {formatBytes(bytesProcessed)}
              </span>
            )}
          </div>

          <button
            onClick={toggle}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-teal-500/40 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:text-white"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <Link
            href="/account"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-teal-500/50 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
          >
            <User className="h-3.5 w-3.5 text-teal-500" />
            <span>{user ? user.plan.toUpperCase() : "Sign In"}</span>
          </Link>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Open navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 md:hidden dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Smooth Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-slate-200/80 bg-white/95 px-4 py-3 md:hidden dark:border-white/10 dark:bg-[#071112]/95"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-xl px-3.5 py-2.5 text-sm font-bold transition",
                    isActive(l.href)
                      ? "bg-teal-500/15 text-teal-700 dark:text-teal-300"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                  )}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
