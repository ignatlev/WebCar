"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, CheckCircle2, CreditCard, KeyRound, PlusCircle, Undo2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SelectField, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatKm, formatMoney, toDateTimeLocal } from "@/lib/format";

type Props = {
  id: string;
  status: string;
  balance: number;
  returnAt: string;
  canHandOver: boolean;
  odometerKm: number;
  startOdometerKm: number | null;
  returnLocationId: string;
  locations: { id: string; name: string }[];
  can: { write: boolean; manage: boolean; pay: boolean };
};

type Dialog = null | "start" | "return" | "extend" | "charge" | "pay" | "cancel";

export function ReservationActions(p: Props) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [values, setValues] = useState({
    startOdometerKm: String(p.odometerKm),
    endOdometerKm: String(p.startOdometerKm ?? p.odometerKm),
    returnLocationId: p.returnLocationId,
    returnAt: toDateTimeLocal(new Date(new Date(p.returnAt).getTime() + 24 * 60 * 60 * 1000)),
    description: "",
    amount: "",
    payAmount: (Math.max(0, p.balance) / 100).toFixed(2),
    method: "CARD",
    cardLast4: "",
    reason: "",
  });
  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function run(body: Record<string, unknown>, success: string, url = `/api/reservations/${p.id}`, method: "PATCH" | "POST" = "PATCH") {
    setBusy(true);
    const res = await api<{ lateDays?: number; refunded?: number }>(method, url, body);
    setBusy(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    setFields({});
    setDialog(null);
    let msg = success;
    if (res.data?.lateDays) msg += ` A late-return charge for ${res.data.lateDays} day(s) was added.`;
    if (res.data?.refunded) msg += ` ${formatMoney(res.data.refunded)} refunded (simulated).`;
    toast.success(msg);
    router.refresh();
  }

  const s = p.status;
  const open = (d: Dialog) => {
    setFields({});
    setDialog(d);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {p.can.write && s === "PENDING" && (
        <Button icon={<CheckCircle2 className="h-4 w-4" />} loading={busy && dialog === null} onClick={() => run({ action: "confirm" }, "Reservation confirmed.")}>
          Confirm
        </Button>
      )}
      {p.can.manage && s === "CONFIRMED" && p.canHandOver && (
        <Button icon={<KeyRound className="h-4 w-4" />} onClick={() => open("start")}>
          Hand over vehicle
        </Button>
      )}
      {p.can.manage && s === "ACTIVE" && (
        <Button icon={<Undo2 className="h-4 w-4" />} onClick={() => open("return")}>
          Register return
        </Button>
      )}
      {p.can.pay && s !== "CANCELLED" && p.balance > 0 && (
        <Button variant="secondary" icon={<CreditCard className="h-4 w-4" />} onClick={() => open("pay")}>
          Record payment
        </Button>
      )}
      {p.can.manage && ["PENDING", "CONFIRMED", "ACTIVE"].includes(s) && (
        <Button variant="outline" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => open("extend")}>
          Extend
        </Button>
      )}
      {p.can.manage && ["ACTIVE", "COMPLETED"].includes(s) && (
        <Button variant="outline" icon={<PlusCircle className="h-4 w-4" />} onClick={() => open("charge")}>
          Add charge
        </Button>
      )}
      {p.can.write && ["PENDING", "CONFIRMED"].includes(s) && (
        <Button variant="ghost" className="text-red-600" icon={<XCircle className="h-4 w-4" />} onClick={() => open("cancel")}>
          Cancel booking
        </Button>
      )}

      <Modal open={dialog === "start"} onClose={() => setDialog(null)} title="Hand over vehicle" description="Starts the rental and marks the vehicle as rented." size="sm">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run({ action: "start", startOdometerKm: Number(values.startOdometerKm) }, "Rental started."); }}>
          <TextField label="Odometer at pickup (km)" type="number" min={p.odometerKm} value={values.startOdometerKm} onChange={set("startOdometerKm")} error={fields.startOdometerKm} hint={`Last recorded: ${formatKm(p.odometerKm)}`} />
          <DialogButtons busy={busy} onCancel={() => setDialog(null)} label="Start rental" />
        </form>
      </Modal>

      <Modal open={dialog === "return"} onClose={() => setDialog(null)} title="Register vehicle return" description="Completes the rental. Late returns are charged automatically after a 1 hour grace period." size="sm">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run({ action: "return", endOdometerKm: Number(values.endOdometerKm), returnLocationId: values.returnLocationId }, "Vehicle returned and rental completed."); }}>
          <TextField label="Odometer at return (km)" type="number" min={p.startOdometerKm ?? 0} value={values.endOdometerKm} onChange={set("endOdometerKm")} error={fields.endOdometerKm} hint={p.startOdometerKm !== null ? `Start: ${formatKm(p.startOdometerKm)}` : undefined} />
          <SelectField label="Returned to" value={values.returnLocationId} onChange={set("returnLocationId")} error={fields.returnLocationId}>
            {p.locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </SelectField>
          <DialogButtons busy={busy} onCancel={() => setDialog(null)} label="Complete rental" />
        </form>
      </Modal>

      <Modal open={dialog === "extend"} onClose={() => setDialog(null)} title="Extend rental" description="The price is recalculated with the original daily rate. Extensions that clash with another booking are refused." size="sm">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run({ action: "extend", returnAt: new Date(values.returnAt).toISOString() }, "Rental extended."); }}>
          <TextField label="New return date & time" type="datetime-local" value={values.returnAt} min={toDateTimeLocal(p.returnAt)} onChange={set("returnAt")} error={fields.returnAt} />
          <DialogButtons busy={busy} onCancel={() => setDialog(null)} label="Extend" />
        </form>
      </Modal>

      <Modal open={dialog === "charge"} onClose={() => setDialog(null)} title="Add additional charge" description="For example fuel, cleaning, tolls or damage." size="sm">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run({ action: "charge", description: values.description, amount: Math.round(Number(values.amount) * 100) }, "Charge added."); }}>
          <TextField label="Description" value={values.description} onChange={set("description")} error={fields.description} placeholder="e.g. Refuelling" />
          <TextField label="Amount (€)" type="number" min="0.01" step="0.01" value={values.amount} onChange={set("amount")} error={fields.amount} />
          <DialogButtons busy={busy} onCancel={() => setDialog(null)} label="Add charge" />
        </form>
      </Modal>

      <Modal open={dialog === "pay"} onClose={() => setDialog(null)} title="Record payment (simulated)" description="No payment provider is connected: this records a simulated payment and no money is transferred." size="sm">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run({ amount: Math.round(Number(values.payAmount) * 100), method: values.method, cardLast4: values.method === "CARD" ? values.cardLast4 : "" }, "Simulated payment recorded.", `/api/reservations/${p.id}/payments`, "POST"); }}>
          <TextField label="Amount (€)" type="number" min="0.01" step="0.01" max={(p.balance / 100).toFixed(2)} value={values.payAmount} onChange={set("payAmount")} error={fields.amount} hint={`Outstanding: ${formatMoney(p.balance)}`} />
          <SelectField label="Method" value={values.method} onChange={set("method")}>
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank transfer</option>
          </SelectField>
          {values.method === "CARD" && (
            <TextField label="Card last 4 digits" inputMode="numeric" maxLength={4} value={values.cardLast4} onChange={set("cardLast4")} error={fields.cardLast4} hint="Full card numbers are never collected or stored." />
          )}
          <DialogButtons busy={busy} onCancel={() => setDialog(null)} label="Record payment" />
        </form>
      </Modal>

      <Modal open={dialog === "cancel"} onClose={() => setDialog(null)} title="Cancel reservation?" description="The vehicle is released and anything paid is refunded (simulated). This cannot be undone." size="sm">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run({ action: "cancel", reason: values.reason }, "Reservation cancelled."); }}>
          <TextField label="Reason (optional)" value={values.reason} onChange={set("reason")} />
          <DialogButtons busy={busy} onCancel={() => setDialog(null)} label="Cancel reservation" danger />
        </form>
      </Modal>
    </div>
  );
}

function DialogButtons({ busy, onCancel, label, danger }: { busy: boolean; onCancel: () => void; label: string; danger?: boolean }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="ghost" onClick={onCancel} disabled={busy}>
        Back
      </Button>
      <Button type="submit" variant={danger ? "danger" : "primary"} loading={busy}>
        {label}
      </Button>
    </div>
  );
}
