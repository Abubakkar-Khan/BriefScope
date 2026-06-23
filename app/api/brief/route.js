import { createBrief } from "../../../lib/brief";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const result = await createBrief({
    topic: searchParams.get("topic"),
    from: searchParams.get("from"),
    to: searchParams.get("to")
  });

  return Response.json(result.body, { status: result.status });
}
