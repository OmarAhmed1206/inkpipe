import Link from "next/link";
import { Award, ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const OPEN_SOURCE = [
  { name: "Next.js", license: "MIT", role: "React framework & static/app routing", url: "https://nextjs.org" },
  { name: "React", license: "MIT", role: "UI rendering & component state", url: "https://react.dev" },
  { name: "pdf-lib", license: "MIT", role: "In-browser PDF creation, merging, booklet imposition, stamping & metadata", url: "https://pdf-lib.js.org" },
  { name: "fflate", license: "MIT", role: "Fast client-side ZIP packaging", url: "https://github.com/101arrowz/fflate" },
  { name: "Framer Motion", license: "MIT", role: "Smooth layout transitions & animations", url: "https://www.framer.com/motion" },
  { name: "Lucide Icons", license: "ISC", role: "Crisp minimalist iconography", url: "https://lucide.dev" },
  { name: "Tailwind CSS", license: "MIT", role: "Utility-first responsive & dark/light styling", url: "https://tailwindcss.com" },
  { name: "FastAPI", license: "MIT", role: "High-speed Python backend API", url: "https://fastapi.tiangolo.com" },
  { name: "SQLAlchemy", license: "MIT", role: "PostgreSQL & SQLite database ORM", url: "https://www.sqlalchemy.org" },
  { name: "dnspython", license: "ISC", role: "Live email domain MX verification", url: "https://www.dnspython.org" },
];

export default function LicensesPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:underline dark:text-teal-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
          <Award className="h-3.5 w-3.5" /> Attribution &amp; Open Source
        </div>

        <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Credits, Licenses &amp; Copyright
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          © {new Date().getFullYear()} <strong>Inkpipe</strong>. All original branding, design,
          workflows, and studio code belong to Inkpipe. Huge thanks to the open-source projects
          that power our local-first PDF studio and backend:
        </p>

        <div className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-2">
          {OPEN_SOURCE.map((pkg) => (
            <div
              key={pkg.name}
              className="glass-panel flex items-center justify-between gap-4 rounded-2xl p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {pkg.name}
                  </span>
                  <span className="rounded-full bg-teal-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-teal-700 dark:text-teal-300">
                    {pkg.license}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {pkg.role}
                </p>
              </div>
              <a
                href={pkg.url}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-xs font-bold text-teal-600 hover:underline dark:text-teal-300"
              >
                Website ↗
              </a>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
