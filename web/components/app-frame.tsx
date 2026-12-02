"use client";

// The notebook itself: the marbled cover with its label and the wallet, the index tabs along the top of the
// page, the sewn graph-paper page, and the witness line at its foot.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { WalletButton, WrongChainBanner } from "@/components/wallet";
import { addressUrl } from "@/lib/chain";
import { REPO_URL, contractAddress } from "@/lib/config";
import { short } from "@/lib/format";

const TABS: { href: string; label: string; bg: string }[] = [
  { href: "/", label: "Front page", bg: "#f2d16b" },
  { href: "/registry", label: "The register", bg: "#9fd3c0" },
  { href: "/mine", label: "My notebook", bg: "#f4a9a0" },
  { href: "/new", label: "New entry", bg: "#b9c7f2" },
  { href: "/how", label: "Method", bg: "#d8c8ef" },
];

function current(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/registry") return path.startsWith("/registry") || path.startsWith("/study");
  return path.startsWith(href);
}

export function AppFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1060px] flex-col px-2.5 pt-4 pb-10 sm:px-5 sm:pt-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
        <Link href="/" className="cover-label flex items-center gap-3 px-4 py-2 text-ink no-underline" aria-label="Prereg, front page">
          <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
            <rect x="6" y="6" width="52" height="52" rx="5" fill="none" stroke="#1b2a4a" strokeWidth="4" />
            <path d="M18 34l9 9 19-22" fill="none" stroke="#1f7a4a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="flex flex-col leading-none">
            <span className="head text-[10px] font-bold tracking-[0.2em] text-ink-2 uppercase">Laboratory notebook</span>
            <span className="head text-[24px] font-bold tracking-tight">Prereg</span>
          </span>
        </Link>
        <WalletButton />
      </div>
      <WrongChainBanner />
      <nav aria-label="Sections" className="-mb-px flex gap-1 overflow-x-auto pl-5 [scrollbar-width:none] sm:gap-1.5 sm:pl-8">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className="tab no-underline" style={{ background: t.bg }} aria-current={current(path, t.href) ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      <main id="main" className="sheet flex-1 px-4 pt-6 pb-8 sm:px-10 sm:pt-8 sm:pl-14">
        {children}
        <footer className="mt-14 grid gap-3 border-t-2 border-ink pt-3 text-[13px] text-ink-2 sm:grid-cols-[1fr_auto]">
          <div>
            <div className="pagebox-label">Witnessed and understood by</div>
            <p className="hand text-[18px] text-ink">the validators of GenLayer Studio, chain 61999</p>
          </div>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
            <a className="link mono text-[12px]" href={addressUrl(contractAddress())} target="_blank" rel="noreferrer">
              register {short(contractAddress())}
            </a>
            {REPO_URL && (
              <a className="link" href={REPO_URL} target="_blank" rel="noreferrer">
                source
              </a>
            )}
            <span>Every study, venue and number in the demo is invented.</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
