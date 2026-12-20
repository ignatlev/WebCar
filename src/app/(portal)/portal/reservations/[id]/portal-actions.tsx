"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { TextField } from "@/components/ui/field";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatMoney } from "@/lib/format";

export function PortalBookingActions({ id, status, balance }: { id: string; status: string; balance: number }) {
  const router = useRouter();
  const toast = useToast();
  const [paying, setPaying] = useState(false);
  const [last4, setLast4] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(last4)) {
      setError("Enter the last 4 digits");
      return;
    }
    setBusy(true);
    const res = await api<{ reference: string }>("POST", `/api/portal/reservations/${id}/pay`, { cardLast4: last4 });
    setBusy(false);
    if (!res.ok) {
      setError(res.fields?.cardLast4);
      toast.error(res.error);
      return;
    }
    setPaying(false);
    toast.success(`Payment ${res.data.reference} recorded (simulated). Your booking is confirmed.`);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status !== "CANCELLED" && balance > 0 && (
        <Button icon={<CreditCard className="h-4 w-4" />} onClick={() => setPaying(true)}>
          Pay {formatMoney(balance)}
        </Button>
      )}
      {["PENDING", "CONFIRMED"].includes(status) && (
        <ConfirmButton
          title="Cancel this booking?"
          message="The car will be released and anything you paid will be refunded (simulated). This cannot be undone."
          confirmLabel="Cancel booking"
          buttonVariant="ghost"
          icon={<XCircle className="h-4 w-4" />}
          onConfirm={async () => {
            const res = await api("PATCH", `/api/portal/reservations/${id}`, { action: "cancel" });
            if (!res.ok) {
              toast.error(res.error);
              return false;
            }
            toast.success("Booking cancelled.");
            router.refresh();
          }}
        >
          Cancel booking
        </ConfirmButton>
      )}
      <Modal open={paying} onClose={() => setPaying(false)} title="Pay online (test checkout)" description="This is a simulated payment for demonstration. No card is charged." size="sm">
        <form onSubmit={pay} className="space-y-4" noValidate>
          <p className="rounded-xl bg-card-muted p-3 text-sm">
            Amount due: <strong>{formatMoney(balance)}</strong>
          </p>
          <TextField label="Last 4 digits of your card" inputMode="numeric" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))} error={error} hint="We never ask for or store full card numbers." />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPaying(false)}>
              Back
            </Button>
            <Button type="submit" loading={busy}>
              Pay {formatMoney(balance)}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
