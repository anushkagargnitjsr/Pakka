import { NextResponse } from "next/server";
import { EventRequestSchema, apiError, parseJsonBody } from "@/lib/ai";
import { evaluateEvent } from "@/lib/engine";

export async function POST(request: Request) {
  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = EventRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Invalid event request.",
      parsed.error.flatten()
    );
  }

  const evaluation = evaluateEvent(parsed.data.plan, parsed.data.event);
  return NextResponse.json({
    ...evaluation,
    returnsLabel: "assumed",
  });
}
