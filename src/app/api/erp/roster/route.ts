import { seedData } from "@/lib/seed";

// Stand-in for a school ERP. A real connector would return this same shape.
const EXTRA: Record<string, string[]> = { "9-B": ["Akash Dubey", "Bindu Pillai", "Charan Teja", "Divya Sharma", "Faisal Khan", "Geeta Rawat", "Hemant Soni", "Jyoti Das", "Kunal Shah", "Madhuri Naik", "Nitin Rana"] };

export function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("class") ?? "";
  const seeded = seedData().students.filter((s) => `${s.className}-${s.section}` === key).map((s) => s.name);
  const names = seeded.length ? seeded : Object.hasOwn(EXTRA, key) ? EXTRA[key] : undefined;
  if (!names) return Response.json({ error: `The school system has no class list for ${key || "that class"}.` }, { status: 404 });
  return Response.json({ source: "the demo school system", class: key, students: names.map((name, i) => ({ rollNo: i + 1, name })) });
}
