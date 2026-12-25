// The window opened from the consent table: log how many consent forms are in for a class,
// and copy or print the parent consent form.
import { Copy, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { centre } from "@/data/centre";
import type { Batch, ConsentRecord } from "@/data/types";
import { consentFormText } from "@/lib/privacy";
import { logConsent, recordAudit } from "@/lib/privacy-store";
import { printText } from "@/lib/print";

type ConsentDialogProps = { batch: Batch; record: ConsentRecord; onClose: () => void };

export function ConsentDialog({ batch, record, onClose }: ConsentDialogProps) {
  const [consents, setConsents] = useState(String(record.consents));
  const [noticeSent, setNoticeSent] = useState(record.noticeSent);
  const form = consentFormText(centre.name, centre.city, batch);

  const count = Number(consents);
  const valid =
    consents.trim() !== "" && Number.isInteger(count) && count >= 0 && count <= record.students;

  async function copyForm() {
    try {
      await navigator.clipboard.writeText(form);
      recordAudit("Parent notice generated", `${batch.name}: copied`);
      toast.success("Consent form copied");
    } catch {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  }

  function printForm() {
    recordAudit("Parent notice generated", `${batch.name}: printed`);
    printText(`Consent form - ${batch.name}`, form);
  }

  function save() {
    if (!valid) return;
    logConsent(batch.id, batch.name, count, noticeSent);
    toast.success("Consent logged", {
      description: `${batch.name}: ${count} / ${record.students} students`,
    });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <DialogHeader className="border-b px-4 py-3 text-left">
          <DialogTitle className="text-base">Consent: {batch.name}</DialogTitle>
          <DialogDescription className="text-[13px]">
            Counts only. Keep the signed forms in the centre&apos;s own files.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 border-b px-4 py-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="consents-collected" className="text-xs">
              Consents collected (of {record.students} students)
            </Label>
            <Input
              id="consents-collected"
              type="number"
              inputMode="numeric"
              min={0}
              max={record.students}
              value={consents}
              onChange={(event) => setConsents(event.target.value)}
              aria-invalid={!valid}
              className="h-9"
            />
            {!valid && (
              <p role="alert" className="text-xs text-destructive">
                Enter a whole number from 0 to {record.students}.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 sm:justify-start sm:pt-5">
            <Label htmlFor="notice-sent" className="text-xs">
              Parent notice sent
            </Label>
            <Switch id="notice-sent" checked={noticeSent} onCheckedChange={setNoticeSent} />
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">DPDP Parent Consent Form</h3>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => void copyForm()}>
                <Copy className="size-4" strokeWidth={1.75} aria-hidden="true" />
                Copy
              </Button>
              <Button variant="outline" size="sm" onClick={printForm}>
                <Printer className="size-4" strokeWidth={1.75} aria-hidden="true" />
                Print
              </Button>
            </div>
          </div>
          <pre
            tabIndex={0}
            data-testid="consent-form"
            className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border bg-secondary/40 px-3 py-2 font-sans text-xs leading-5"
          >
            {form}
          </pre>
        </div>

        <DialogFooter className="gap-2 border-t px-4 py-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={!valid}>
            Save consent
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
