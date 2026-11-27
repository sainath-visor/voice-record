import { hasKey } from "@/lib/gemini";
export const dynamic = "force-dynamic";
export const GET = () => Response.json({ ai: hasKey() });
