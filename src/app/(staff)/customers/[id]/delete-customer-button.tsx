"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";

export function DeleteCustomerButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  return (
    <ConfirmButton
      title="Delete customer?"
      message={
        <>
          <strong className="text-ink">{name}</strong> and their portal login will be permanently deleted. Customers with reservations cannot be deleted. Set them to Inactive instead.
        </>
      }
      confirmLabel="Delete customer"
      icon={<Trash2 className="h-4 w-4" />}
      onConfirm={async () => {
        const res = await api("DELETE", `/api/customers/${id}`);
        if (!res.ok) {
          toast.error(res.error);
          return false;
        }
        toast.success("Customer deleted.");
        router.push("/customers");
        router.refresh();
      }}
    >
      Delete
    </ConfirmButton>
  );
}
