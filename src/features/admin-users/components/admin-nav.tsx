"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin/users", label: "Användare" },
  { href: "/admin/create-account", label: "Skapa konto" },
  { href: "/admin/companies", label: "Företag och moduler" },
  { href: "/admin/responsibilities", label: "Ansvariga" },
  { href: "/admin/software", label: "Programvarukatalog" },
  { href: "/admin/audit", label: "Granskningslogg" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap gap-1 border-b text-sm">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2",
              active ? "border-foreground font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
