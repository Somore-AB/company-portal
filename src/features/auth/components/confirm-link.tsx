"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/features/auth/errors";
import { createClient } from "@/lib/supabase/client";
import { FormError } from "./form-error";

type Props = { tokenHash: string; type: "invite" | "recovery" };

// The token is used only when the person clicks, because email security scanners
// (e.g. Microsoft Safe Links) open links automatically and would use it up.
export function ConfirmLink({ tokenHash, type }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const { error: verifyError } = await createClient().auth.verifyOtp({ token_hash: tokenHash, type });
      if (verifyError) {
        setError(authErrorMessage(verifyError));
        return;
      }
      router.replace("/set-password");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      <FormError message={error} />
      <Button onClick={confirm} disabled={pending}>
        {pending ? "Kontrollerar…" : "Fortsätt"}
      </Button>
    </div>
  );
}
