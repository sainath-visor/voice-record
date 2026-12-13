import { describe, expect, it } from "vitest";
import { ask } from "../src/lib/ask";
import { marksCsv, readBackup, toBackup } from "../src/lib/backup";
import { tooMany } from "../src/lib/limit";
import { seedData } from "../src/lib/seed";

const data = seedData();

describe("backup", () => {
  it("restores exactly what was saved", () => expect(readBackup(toBackup(data))).toEqual(data));
  it("refuses other files", () => {
    expect(readBackup("hello")).toBeTypeOf("string");
    expect(readBackup('{"app":"voca","data":{}}')).toBeTypeOf("string");
  });
  it("refuses a damaged entry", () => {
    for (const damaged of [{ students: [null] }, { records: [{}] }, { drafts: [{ id: "x" }] }])
      expect(readBackup(toBackup({ ...data, ...damaged } as never))).toBeTypeOf("string");
  });
  it("writes one row per mark, and no cell can run as a formula", () => {
    const bad = { ...data, students: data.students.map((s, i) => (i === 0 ? { ...s, name: "=1+1" } : s)) };
    expect(marksCsv(data).split("\r\n")).toHaveLength(data.records.length + 1);
    expect(marksCsv(bad)).not.toContain('"=1+1"');
  });
});

describe("asking", () => {
  it("answers about one child", () => expect(ask("How is Rahul doing?", data).text).toMatch(/^Rahul Sharma averages \d+ percent/));
  it("asks which one when two share a name", () => expect(ask("how is Ananya", data).text).toContain("Ananya Iyer and Ananya Das"));
  it("takes a full name", () => expect(ask("tell me about Ananya Das", data).text).toContain("Ananya Das averages"));
  it("lists who needs help", () => expect(ask("who needs help in class 8 A", data).text).toContain("8 A"));
  it("gives a class average", () => expect(ask("class 8 A average", data).text).toMatch(/8 A is \d+ percent/));
  it("says what it can answer otherwise", () => expect(ask("what is the weather", data).text).toContain("Try asking"));
});

describe("rate limit", () => {
  it("stops a flood, then lets the caller back", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4" } });
    for (let i = 0; i < 3; i++) expect(tooMany(req, 3, 1000, 100)).toBe(false);
    expect(tooMany(req, 3, 1000, 200)).toBe(true);
    expect(tooMany(req, 3, 1000, 5000)).toBe(false);
  });
});
