"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

type Props = {
  companyId: string;
  // Sections enabled for this company (company_modules); navigation only.
  assetSections: { slug: string; label: string }[];
  showSoftware: boolean;
};

export function CompanyNav({ companyId, assetSections, showSoftware }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const base = `/${companyId}`;
  const onAssets = pathname.startsWith(`${base}/assets`);

  const items = [
    { href: base, label: "Översikt", active: pathname === base },
    { href: `${base}/employees`, label: "Anställda", active: pathname.startsWith(`${base}/employees`) },
    { href: `${base}/departments`, label: "Avdelningar", active: pathname.startsWith(`${base}/departments`) },
    ...assetSections.map((section) => ({
      href: `${base}/assets?category=${section.slug}`,
      label: section.label,
      active: onAssets && searchParams.get("category") === section.slug,
    })),
    ...(showSoftware
      ? [
          {
            href: `${base}/software`,
            label: "Programvara och licenser",
            active: pathname.startsWith(`${base}/software`),
          },
        ]
      : []),
  ];

  return (
    <nav className="flex flex-wrap gap-1 border-b text-sm">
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
