"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Card, CardBody } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/client-api";
import { titleCase, toDateInput } from "@/lib/format";
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_CATEGORIES, vehicleSchema } from "@/lib/validation";
import { VehiclePhoto } from "./vehicle-photo";

export type VehicleFormValues = {
  brand: string;
  model: string;
  year: number | string;
  registrationNumber: string;
  vin: string;
  category: string;
  fuelType: string;
  transmission: string;
  color: string;
  seats: number | string;
  odometerKm: number | string;
  dailyRate: number;
  description: string;
  imageUrl: string | null;
  status: string;
  locationId: string | null;
  nextServiceDue: string | Date | null;
};

export function VehicleForm({ vehicleId, initial, locations }: { vehicleId?: string; initial?: VehicleFormValues; locations: { id: string; name: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    brand: initial?.brand ?? "",
    model: initial?.model ?? "",
    year: String(initial?.year ?? new Date().getFullYear()),
    registrationNumber: initial?.registrationNumber ?? "",
    vin: initial?.vin ?? "",
    category: initial?.category ?? "SEDAN",
    fuelType: initial?.fuelType ?? "PETROL",
    transmission: initial?.transmission ?? "AUTOMATIC",
    color: initial?.color ?? "",
    seats: String(initial?.seats ?? 5),
    odometerKm: String(initial?.odometerKm ?? 0),
    dailyRate: initial ? (initial.dailyRate / 100).toFixed(2) : "",
    description: initial?.description ?? "",
    imageUrl: initial?.imageUrl ?? "",
    status: initial?.status ?? "AVAILABLE",
    locationId: initial?.locationId ?? "",
    nextServiceDue: initial?.nextServiceDue ? toDateInput(initial.nextServiceDue) : "",
  });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    const res = await api<{ url: string }>("POST", "/api/uploads", body);
    setUploading(false);
    if (res.ok) {
      setForm((f) => ({ ...f, imageUrl: res.data.url }));
      toast.success("Image uploaded.");
    } else toast.error(res.error);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...form, dailyRate: Math.round(Number(form.dailyRate) * 100), locationId: form.locationId || null };
    const parsed = vehicleSchema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setFields(errs);
      toast.error("Please correct the highlighted fields.");
      return;
    }
    setFields({});
    setSaving(true);
    const res = await api<{ id: string }>(vehicleId ? "PUT" : "POST", vehicleId ? `/api/vehicles/${vehicleId}` : "/api/vehicles", payload);
    setSaving(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      toast.error(res.error);
      return;
    }
    toast.success(vehicleId ? "Vehicle updated." : "Vehicle added to the fleet.");
    router.push(`/vehicles/${res.data.id}`);
    router.refresh();
  }

  const statusOptions = vehicleId
    ? [
        { value: initial && ["MAINTENANCE", "UNAVAILABLE"].includes(initial.status) ? "AVAILABLE" : initial?.status ?? "AVAILABLE", label: "In service (status follows bookings)" },
        { value: "MAINTENANCE", label: "Maintenance" },
        { value: "UNAVAILABLE", label: "Unavailable" },
      ]
    : [
        { value: "AVAILABLE", label: "Available" },
        { value: "MAINTENANCE", label: "Maintenance" },
        { value: "UNAVAILABLE", label: "Unavailable" },
      ];
  const currentStatusValue = ["MAINTENANCE", "UNAVAILABLE"].includes(form.status) ? form.status : statusOptions[0].value;

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card>
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <TextField label="Brand" value={form.brand} onChange={set("brand")} error={fields.brand} required />
          <TextField label="Model" value={form.model} onChange={set("model")} error={fields.model} required />
          <TextField label="Year" type="number" inputMode="numeric" value={form.year} onChange={set("year")} error={fields.year} required />
          <TextField label="Colour" value={form.color} onChange={set("color")} error={fields.color} required />
          <TextField label="Registration number" value={form.registrationNumber} onChange={set("registrationNumber")} error={fields.registrationNumber} required className="uppercase" />
          <TextField label="VIN" value={form.vin} onChange={set("vin")} error={fields.vin} maxLength={17} required className="uppercase" hint="17 characters" />
          <SelectField label="Category" value={form.category} onChange={set("category")} error={fields.category}>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {titleCase(c)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Fuel type" value={form.fuelType} onChange={set("fuelType")} error={fields.fuelType}>
            {FUEL_TYPES.map((c) => (
              <option key={c} value={c}>
                {titleCase(c)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Transmission" value={form.transmission} onChange={set("transmission")} error={fields.transmission}>
            {TRANSMISSIONS.map((c) => (
              <option key={c} value={c}>
                {titleCase(c)}
              </option>
            ))}
          </SelectField>
          <TextField label="Seats" type="number" min={1} max={12} value={form.seats} onChange={set("seats")} error={fields.seats} />
          <TextField label="Odometer (km)" type="number" min={0} value={form.odometerKm} onChange={set("odometerKm")} error={fields.odometerKm} />
          <TextField label="Daily rate (€)" type="number" min={1} step="0.01" value={form.dailyRate} onChange={set("dailyRate")} error={fields.dailyRate} required />
          <TextAreaField label="Description" value={form.description} onChange={set("description")} error={fields.description} wrapperClassName="sm:col-span-2" rows={4} />
        </CardBody>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardBody className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Vehicle photo</p>
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-dashed border-line bg-card-muted">
                {form.imageUrl ? (
                  <VehiclePhoto src={form.imageUrl} alt="Vehicle photo preview" fill sizes="22rem" className="object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-sm text-muted">No photo yet</div>
                )}
                {uploading && (
                  <div className="absolute inset-0 grid place-items-center bg-card/70">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Uploading" />
                  </div>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Upload vehicle photo" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              <div className="mt-2 flex gap-2">
                <Button variant="secondary" size="sm" icon={<ImagePlus className="h-4 w-4" />} onClick={() => fileRef.current?.click()} disabled={uploading}>
                  Upload image
                </Button>
                {form.imageUrl && (
                  <Button variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, imageUrl: "" }))}>
                    Remove
                  </Button>
                )}
              </div>
              {fields.imageUrl && <p className="mt-1 text-xs text-red-600">{fields.imageUrl}</p>}
              <p className="mt-1 text-xs text-muted">JPEG, PNG or WebP, up to 5 MB.</p>
            </div>
            <SelectField label="Status" value={currentStatusValue} onChange={set("status")} error={fields.status}>
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
            <SelectField label="Home branch" value={form.locationId} onChange={set("locationId")} error={fields.locationId}>
              <option value="">No branch</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </SelectField>
            <TextField label="Next service due" type="date" value={form.nextServiceDue} onChange={set("nextServiceDue")} error={fields.nextServiceDue} />
          </CardBody>
        </Card>
        <div className="flex gap-2">
          <Button type="submit" loading={saving} className="flex-1">
            {vehicleId ? "Save changes" : "Add vehicle"}
          </Button>
          <Button variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}
