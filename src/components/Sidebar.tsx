"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquarePlus, Users, Settings, Dumbbell, Home, LayoutTemplate } from "lucide-react";

const VOCI = [
  { href: "/", etichetta: "Home", icona: Home },
  { href: "/nuova-scheda", etichetta: "Nuova Scheda", icona: MessageSquarePlus },
  { href: "/clienti", etichetta: "Clienti e Archivio", icona: Users },
  { href: "/modelli", etichetta: "Modelli", icona: LayoutTemplate },
  { href: "/impostazioni", etichetta: "Impostazioni", icona: Settings },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="flex shrink-0 flex-row items-center gap-1 border-b border-slate-200 bg-slate-900 px-2 py-2 text-white md:h-screen md:w-64 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-4 md:py-6">
      <div className="mr-2 flex items-center gap-2 px-2 md:mb-8 md:mr-0">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
          <Dumbbell className="h-6 w-6" />
        </div>
        <div className="hidden md:block">
          <div className="text-lg font-bold leading-tight">Gym Schede</div>
          <div className="text-xs text-slate-400">con intelligenza artificiale</div>
        </div>
      </div>
      <nav className="flex flex-1 flex-row gap-1 md:flex-col md:gap-2">
        {VOCI.map(({ href, etichetta, icona: Icona }) => {
          const attiva = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition md:px-4 md:py-3.5 md:text-base ${
                attiva ? "bg-brand-600 text-white shadow-lg shadow-brand-600/30" : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icona className="h-5 w-5 shrink-0" />
              <span className="hidden sm:inline">{etichetta}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
