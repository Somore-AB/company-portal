"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-xl font-semibold">Något gick fel</h1>
      <p className="text-sm text-muted-foreground">Ett oväntat fel inträffade. Försök igen om en stund.</p>
      <Button onClick={() => retry()}>Försök igen</Button>
    </main>
  );
}
