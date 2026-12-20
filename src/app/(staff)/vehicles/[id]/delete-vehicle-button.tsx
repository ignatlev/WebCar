"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";

export function DeleteVehicleButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  return (
    <ConfirmButton
      title="Delete vehicle?"
      message={
        <>
          <strong className="text-ink">{name}</strong> will be permanently removed. Vehicles with reservation history cannot be deleted. Set them to Unavailable instead.
        </>
      }
      confirmLabel="Delete vehicle"
      icon={<Trash2 className="h-4 w-4" />}
      onConfirm={async () => {
        const res = await api("DELETE", `/api/vehicles/${id}`);
        if (!res.ok) {
          toast.error(res.error);
          return false;
        }
        toast.success("Vehicle deleted.");
        router.push("/vehicles");
        router.refresh();
      }}
    >
      Delete
    </ConfirmButton>
  );
}
