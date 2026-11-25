import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-xl font-semibold">Sidan hittades inte</h1>
      <p className="text-sm text-muted-foreground">Sidan finns inte, eller så saknar du behörighet att se den.</p>
      <Link href="/" className="text-sm underline-offset-4 hover:underline">
        Till startsidan
      </Link>
    </main>
  );
}
