"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "./Icon";

const TABS = [["/", "Home", "home"], ["/students", "Students", "students"], ["/settings", "Settings", "settings"]] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { saveFailed } = useStore();
  const path = usePathname();
  // lets the app open without a network, and be added to the home screen
  useEffect(() => { if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {}); }, []);
  return (
    <>
      <main className="mx-auto w-full max-w-md px-4 pt-5 pb-32 md:max-w-2xl">
        {saveFailed && <p className="note-block mb-3">This browser is not saving data. Keep this tab open, or leave private browsing.</p>}
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-3 z-20 mx-auto flex w-[calc(100%-2rem)] max-w-sm justify-between rounded-[26px] rounded-br-lg bg-ink p-2 shadow-xl" aria-label="Main">
        {TABS.map(([href, label, icon]) => {
          const on = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[20px] text-sm font-medium ${on ? "bg-white/15 text-white" : "text-white/55"}`}>
              <Icon name={icon} />{label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
