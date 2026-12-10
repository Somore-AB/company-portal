"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { fillMissingIcons } from "../actions";

// Fetches the icons some links still lack once Översikt has loaded, then shows them.
export function FillMissingIcons({ companyId }: { companyId: string }) {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fillMissingIcons(companyId).then(
      (filled) => {
        if (filled) router.refresh();
      },
      (error: unknown) => console.error("Fetching link icons failed", error),
    );
  }, [companyId, router]);

  return null;
}
