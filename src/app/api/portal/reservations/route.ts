import { NextResponse } from "next/server";
import { ApiError, apiUser, handle, parseJson } from "@/lib/api";
import { reservationSchema } from "@/lib/validation";
import { createReservation } from "@/lib/services/reservations";

export const POST = handle(async (req) => {
  const user = await apiUser("portal:use");
  if (!user.customerId) throw new ApiError(403, "No customer profile is linked to this account.");
  const input = await parseJson(req, reservationSchema.omit({ customerId: true }));
  const reservation = await createReservation({ ...input, customerId: user.customerId }, null);
  return NextResponse.json({ id: reservation.id, code: reservation.code }, { status: 201 });
});
