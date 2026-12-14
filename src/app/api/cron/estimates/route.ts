import { refreshDueEstimates } from "@/lib/estimates";

// Called by Vercel Cron (see vercel.json). Vercel sends "Authorization: Bearer <CRON_SECRET>".
export const maxDuration = 300;

export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected || request.headers.get("authorization") !== `Bearer ${expected}`) {
    return new Response("Not allowed", { status: 401 });
  }
  const result = await refreshDueEstimates();
  return Response.json(result);
}
