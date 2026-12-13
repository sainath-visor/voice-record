import { blocked, readLimited } from "@/lib/guard";

// Stand-in for the school's messaging service. The school office holds the parents' numbers and
// would send from its own side. Nothing is sent or stored here.
export async function POST(req: Request) {
  const no = blocked(req);
  if (no) return no;
  const raw = await readLimited(req, 5_000);
  const body = await raw?.json().catch(() => null);
  if (typeof body?.studentId !== "string" || typeof body?.message !== "string" || !body.message.trim())
    return Response.json({ error: "A student and a message are required" }, { status: 400 });
  return Response.json({ prototype: true, sent: false });
}
