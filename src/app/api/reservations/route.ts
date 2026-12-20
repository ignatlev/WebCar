import { NextResponse } from "next/server";
import { apiUser, handle, parseJson } from "@/lib/api";
import { reservationSchema } from "@/lib/validation";
import { createReservation } from "@/lib/services/reservations";

export const POST = handle(async (req) => {
  const user = await apiUser("reservations:write");
  const input = await parseJson(req, reservationSchema);
  const reservation = await createReservation(input, user.id);
  return NextResponse.json(reservation, { status: 201 });
});
