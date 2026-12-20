"use client";

import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { formatMoney } from "@/lib/format";

export function RefundButton({ id, reference, amount }: { id: string; reference: string; amount: number }) {
  const router = useRouter();
  const toast = useToast();
  return (
    <ConfirmButton
      size="sm"
      buttonVariant="ghost"
      title="Issue refund?"
      message={
        <>
          A simulated refund of <strong className="text-ink">{formatMoney(amount)}</strong> will be recorded for {reference}. No real money is moved.
        </>
      }
      confirmLabel="Refund"
      onConfirm={async () => {
        const res = await api("POST", `/api/transactions/${id}/refund`);
        if (!res.ok) {
          toast.error(res.error);
          return false;
        }
        toast.success("Simulated refund recorded.");
        router.refresh();
      }}
    >
      Refund
    </ConfirmButton>
  );
}
