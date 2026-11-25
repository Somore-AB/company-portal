"use client";

import { useEffect, useState } from "react";
import { authErrorMessage } from "@/features/auth/errors";
import type { NextPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";
import { MfaEnroll } from "./mfa-enroll";
import { TotpCodeForm } from "./totp-code-form";

type FactorState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; factorId: string | null };

// Factors are loaded from the browser: listFactors calls Supabase Auth, which
// rate-limits per IP, and from the server every user would share one limit.
export function MfaStep({ next }: { next: NextPath }) {
  const [state, setState] = useState<FactorState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    createClient()
      .auth.mfa.listFactors()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setState({ status: "error", message: authErrorMessage(error) });
          return;
        }
        // `totp` contains verified factors only.
        setState({ status: "ready", factorId: data.totp[0]?.id ?? null });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") return <p className="text-sm text-muted-foreground">Laddar…</p>;
  if (state.status === "error") return <FormError message={state.message} />;

  if (state.factorId) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">Ange koden från din autentiseringsapp.</p>
        <TotpCodeForm factorId={state.factorId} next={next} />
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Tvåstegsverifiering krävs för alla konton. Aktivera den för att fortsätta.
      </p>
      <MfaEnroll next={next} />
    </div>
  );
}
