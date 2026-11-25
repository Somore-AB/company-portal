import { cn } from "@/lib/utils";

type Props = { name: string; logoPath: string | null; size?: "sm" | "lg"; className?: string };

const sizes = { sm: "size-10", lg: "size-16" } as const;

// Round frame so logos of any shape look the same. Without a logo, the initials show.
export function CompanyLogo({ name, logoPath, size = "lg", className }: Props) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white",
        sizes[size],
        className,
      )}
    >
      {logoPath ? (
        // A plain img: next/image adds an inline style attribute, which the CSP blocks.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoPath} alt={`Logotyp för ${name}`} className="size-full object-contain p-[12%]" />
      ) : (
        <span aria-hidden className="text-sm font-semibold text-muted-foreground">
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
}
