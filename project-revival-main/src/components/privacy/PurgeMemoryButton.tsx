// "Purge Session Memory Now" button: asks once, then removes every session report held in this tab.
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { recordAudit } from "@/lib/privacy-store";
import { clearLiveSessions } from "@/lib/session-store";

export function PurgeMemoryButton() {
  function purge() {
    const removed = clearLiveSessions();
    recordAudit("Session memory purged", `${removed} session report(s) removed`);
    toast.success("Session memory purged", {
      description:
        removed === 0
          ? "Nothing was held in memory."
          : `${removed} recorded session ${removed === 1 ? "report was" : "reports were"} removed.`,
    });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Trash2 className="size-4 text-destructive" strokeWidth={1.75} aria-hidden="true" />
          Purge Session Memory Now
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Purge session memory?</AlertDialogTitle>
          <AlertDialogDescription>
            Every locally saved session report is removed and cannot be brought back. Historical
            reports stay.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={purge}>Purge now</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
