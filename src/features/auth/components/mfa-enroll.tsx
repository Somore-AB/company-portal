"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/features/auth/errors";
import type { NextPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";
import { TotpCodeForm } from "./totp-code-form";

type Enrollment = { factorId: string; qrCode: string; secret: string };

export function MfaEnroll({ next }: { next: NextPath }) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function start() {
    startTransition(async () => {
      setError(null);
      const supabase = createClient();

      // Remove abandoned attempts first; an unverified factor would block a new one.
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) {
        setError(authErrorMessage(listError));
        return;
      }
      for (const factor of factors.all) {
        if (factor.factor_type === "totp" && factor.status === "unverified") {
          const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
          if (unenrollError) {
            setError(authErrorMessage(unenrollError));
            return;
          }
        }
      }

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Företagsportalen",
      });
      if (enrollError) {
        setError(authErrorMessage(enrollError));
        return;
      }
      setEnrollment({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
    });
  }

  if (!enrollment) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Du behöver en autentiseringsapp i telefonen, till exempel Microsoft Authenticator eller Google
          Authenticator.
        </p>
        <FormError message={error} />
        <Button onClick={start} disabled={pending}>
          {pending ? "Förbereder…" : "Visa QR-kod"}
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Skanna QR-koden med din autentiseringsapp.</li>
        <li>Skriv in den sexsiffriga koden som appen visar.</li>
      </ol>
      <Image
        src={enrollment.qrCode}
        alt="QR-kod för tvåstegsverifiering"
        width={180}
        height={180}
        unoptimized
        className="mx-auto rounded-md bg-white p-2"
      />
      <p className="text-center text-xs text-muted-foreground">
        Kan du inte skanna? Ange nyckeln manuellt:
        <code className="mt-1 block break-all font-mono text-foreground">{enrollment.secret}</code>
      </p>
      <TotpCodeForm factorId={enrollment.factorId} next={next} />
    </div>
  );
}
