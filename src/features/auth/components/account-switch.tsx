import { Button } from "@/components/ui/button";
import { startAccountSwitch, switchAccount } from "../actions";
import { readParkedAccount } from "../parked-account";

// Header button: "Byt till <name>" when another account is kept, otherwise "Byt konto".
export async function AccountSwitchButton({ currentUserId }: { currentUserId: string }) {
  const parked = await readParkedAccount();

  if (parked && parked.userId !== currentUserId) {
    return (
      <form action={switchAccount}>
        <Button type="submit" variant="outline" size="sm">
          Byt till {parked.label || "sparat konto"}
        </Button>
      </form>
    );
  }
  return (
    <form action={startAccountSwitch}>
      <Button type="submit" variant="ghost" size="sm">
        Byt konto
      </Button>
    </form>
  );
}

// On the login and two-step pages, to go back instead of finishing the second sign-in.
export async function BackToParkedAccount() {
  const parked = await readParkedAccount();
  if (!parked) return null;

  return (
    <form action={switchAccount} className="grid gap-2">
      <p className="text-center text-sm text-muted-foreground">
        {parked.label || "Ett konto"} är fortfarande inloggat i den här webbläsaren.
      </p>
      <Button type="submit" variant="outline">
        Tillbaka till {parked.label || "sparat konto"}
      </Button>
    </form>
  );
}
