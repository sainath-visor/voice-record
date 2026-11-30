"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "./Icon";

interface Props {
  title: ReactNode; sub?: ReactNode; right?: ReactNode; lead?: ReactNode;
  /** opens a page */
  href?: string;
  /** opens in place and shows its data */
  children?: ReactNode;
  startOpen?: boolean;
}

/** The one list card used on every page. It only looks tappable when tapping shows something. */
export function Item({ title, sub, right, lead, href, children, startOpen = false }: Props) {
  const [open, setOpen] = useState(startOpen);
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {sub && <span className="block text-xs text-black/55">{sub}</span>}
      </span>
      {right && <span className="shrink-0 text-black/60">{right}</span>}
      {(href || children) && <Icon name="down" className={`h-4 w-4 shrink-0 text-black/40 transition ${href ? "-rotate-90" : open ? "rotate-180" : ""}`} />}
    </>
  );
  const head = "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-sm";
  return (
    <div className="item">
      {href ? <Link href={href} className={head}>{body}</Link>
        : children ? <button type="button" className={head} aria-expanded={open} onClick={() => setOpen(!open)}>{body}</button>
        : <div className={head}>{body}</div>}
      {children && open && <div className="border-t border-black/5 px-4 py-3 text-sm">{children}</div>}
    </div>
  );
}

/** A plain line inside an opened card. */
export function Line({ left, right, href }: { left: ReactNode; right?: ReactNode; href?: string }) {
  const inner = <><span className="min-w-0">{left}</span><b className="shrink-0">{right}</b></>;
  const style = "flex min-h-11 items-center justify-between gap-3 border-b border-black/5 py-1.5 last:border-0";
  return href ? <Link href={href} className={style}>{inner}</Link> : <div className={style}>{inner}</div>;
}
