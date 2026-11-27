"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

// Shown once, right after a Head Admin creates an account or resets a password.
export function TemporaryPassword({ password }: { password: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div role="status" className="grid gap-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-700 dark:bg-amber-950">
      <div className="flex flex-wrap items-center gap-3">
        <code className="rounded bg-white px-3 py-1.5 font-mono text-base tracking-wider text-foreground dark:bg-black">
          {password}
        </code>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            navigator.clipboard.writeText(password).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
        >
          {copied ? "Kopierat" : "Kopiera"}
        </Button>
      </div>
      <p>
        Lösenordet visas bara nu. Lämna det personligen eller per telefon, aldrig via e-post eller chatt. Personen
        väljer ett eget lösenord vid första inloggningen och ställer in tvåstegsverifiering.
      </p>
    </div>
  );
}
