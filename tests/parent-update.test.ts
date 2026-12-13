import { describe, expect, it } from "vitest";
import { POST } from "../src/app/api/parent-update/route";
import { parentUpdate } from "../src/lib/parent-update";
import { seedData } from "../src/lib/seed";

describe("share with parent", () => {
  const data = seedData();
  const student = data.students[0];

  it("shares marks, strengths and what to work on, but not other notes", () => {
    const own = { ...data, records: data.records.map((r) => ({ ...r, observations: ["Private remark"] })) };
    const text = parentUpdate(own, student)!;
    expect(text).toContain(student.name);
    expect(text).toContain("out of");
    expect(text).not.toContain("Private remark");
  });

  it("has nothing to share for a student with no records", () => {
    expect(parentUpdate({ ...data, records: [] }, student)).toBeNull();
  });

  it("only pretends to send", async () => {
    const res = await POST(new Request("http://localhost/api/parent-update", { method: "POST", body: JSON.stringify({ studentId: student.id, message: "Hello" }) }));
    expect(await res.json()).toEqual({ prototype: true, sent: false });
  });
});
