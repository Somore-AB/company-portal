"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

// A section is active when the path (relative to the company) starts with one of
// its matches and, if given, the category query parameter is equal.
export type NavSection = {
  href: string;
  label: string;
  matches: { path: string; category?: string }[];
};

export function CompanyNav({ companyId, sections }: { companyId: string; sections: NavSection[] }) {
  const pathname = usePathname();
  const category = useSearchParams().get("category");
  const base = `/${companyId}`;

  const isActive = (section: NavSection) =>
    section.matches.some(
      (match) =>
        (match.path === "" ? pathname === base : pathname.startsWith(`${base}${match.path}`)) &&
        (match.category === undefined || match.category === category),
    );

  return (
    <nav className="flex flex-wrap gap-1 border-b text-sm">
      {sections.map((section) => {
        const active = isActive(section);
        return (
          <Link
            key={section.href}
            href={section.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2",
              active ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
