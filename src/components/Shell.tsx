"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";

const NAV: Record<Role, [string, string, string][]> = {
  teacher: [["/", "Home", "🏠"], ["/capture", "Voice", "🎙️"], ["/students", "Students", "👩‍🎓"], ["/assessments", "Tests", "📝"], ["/insights", "Insights", "📈"]],
  admin: [["/", "Overview", "🏠"], ["/setup", "Setup", "⚙️"], ["/students", "Students", "👩‍🎓"], ["/assessments", "Tests", "📝"], ["/insights", "Insights", "📈"]],
  parent: [["/parent", "Progress", "📈"]],
};

export function Shell({ children }: { children: ReactNode }) {
  const { role, setRole, saveFailed } = useStore();
  const path = usePathname();
  const router = useRouter();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const allowed = role === "parent" ? path.startsWith("/parent") : !(role === "admin" && path.startsWith("/capture"));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2">
          <Link href={role === "parent" ? "/parent" : "/"} className="text-lg font-extrabold text-indigo-700">VoiceRecord</Link>
          <nav className="hidden gap-1 md:flex">
            {NAV[role].map(([href, label]) => (
              <Link key={href} href={href} className={`rounded-lg px-3 py-2 text-sm font-semibold ${active(href) ? "bg-indigo-50 text-indigo-700" : "text-slate-600"}`}>{label}</Link>
            ))}
          </nav>
          <select aria-label="View as" className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm font-semibold" value={role}
            onChange={(e) => { const next = e.target.value as Role; setRole(next); router.push(next === "parent" ? "/parent" : "/"); }}>
            <option value="teacher">Teacher</option>
            <option value="admin">Administrator</option>
            <option value="parent">Parent / Student</option>
          </select>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pt-4 pb-28 md:pb-10">
        {saveFailed && <p className="note-block mb-3">This browser is not saving data. Keep this tab open, or leave private browsing.</p>}
        {allowed ? children : <div className="card">This screen is not part of the {role === "admin" ? "administrator" : "parent"} view. Switch the role at the top.</div>}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white md:hidden">
        {NAV[role].map(([href, label, icon]) => (
          <Link key={href} href={href} className={`flex min-h-16 flex-1 flex-col items-center justify-center text-xs font-semibold ${active(href) ? "text-indigo-700" : "text-slate-500"}`}>
            <span className="text-xl" aria-hidden>{icon}</span>{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
