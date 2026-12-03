import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moveArea } from "../actions";

// ▲/▼ for one row of Redigera områden. Plain forms, so they work before JavaScript
// has loaded; the actions are bound here, on the server.
export function MoveButtons({ areaKey, name, first, last }: { areaKey: string; name: string; first: boolean; last: boolean }) {
  return (
    <div className="flex w-7 shrink-0 flex-col items-center pt-3">
      <form action={moveArea.bind(null, areaKey, "up")}>
        <Button type="submit" variant="ghost" size="icon-xs" disabled={first} aria-label={`Flytta upp ${name}`}>
          <ChevronUpIcon />
        </Button>
      </form>
      <form action={moveArea.bind(null, areaKey, "down")}>
        <Button type="submit" variant="ghost" size="icon-xs" disabled={last} aria-label={`Flytta ned ${name}`}>
          <ChevronDownIcon />
        </Button>
      </form>
    </div>
  );
}
