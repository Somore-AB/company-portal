"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function CompanyNav({ companyId }: { companyId: string }) {
  const pathname = usePathname();
  const base = `/${companyId}`;
  const items = [
    { href: base, label: "Översikt", active: pathname === base },
    { href: `${base}/employees`, label: "Anställda", active: pathname.startsWith(`${base}/employees`) },
    { href: `${base}/departments`, label: "Avdelningar", active: pathname.startsWith(`${base}/departments`) },
  ];

  return (
    <nav className="flex gap-1 border-b text-sm">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 py-2",
            item.active ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
