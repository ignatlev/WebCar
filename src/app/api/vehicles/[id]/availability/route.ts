import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle } from "@/lib/api";
import { getVehicleAvailability, MAX_AVAILABILITY_DAYS } from "@/lib/services/availability";

const DAY = 24 * 60 * 60 * 1000;
const querySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const GET = handle<RouteContext<"/api/vehicles/[id]/availability">>(async (req, ctx) => {
  const { id } = await ctx.params;
  const params = Object.fromEntries(req.nextUrl.searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) throw new ApiError(422, "Invalid date range.");
  const from = parsed.data.from ?? new Date(Date.now() - DAY);
  const to = parsed.data.to ?? new Date(from.getTime() + 180 * DAY);
  if (to <= from) throw new ApiError(422, "The end of the range must be after its start.");
  if (to.getTime() - from.getTime() > MAX_AVAILABILITY_DAYS * DAY) throw new ApiError(422, `The range may cover at most ${MAX_AVAILABILITY_DAYS} days.`);

  const availability = await getVehicleAvailability(id, from, to);
  if (!availability) throw new ApiError(404, "Vehicle not found.");
  return NextResponse.json(availability, { headers: { "Cache-Control": "no-store" } });
});
