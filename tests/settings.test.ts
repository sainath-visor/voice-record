import { describe, expect, it } from "vitest";
import { addClass, addSubject, sortClasses, toggleChoice } from "@/lib/classes";
import { displayName, upgradeSettings } from "@/lib/teacher";
import { parseTranscript, rosterFor } from "@/lib/nlu";
import { parseContext } from "@/lib/nlu/context";
import { applyAnswer } from "@/lib/nlu/followups";
import { draftRoster } from "@/lib/nlu/dialog";
import { seedData } from "@/lib/seed";

const data = seedData();
const A = rosterFor(data.students, { className: "8", section: "A" });
const base = data.settings;

describe("teacher title", () => {
  it("follows the chosen gender", () => {
    expect(displayName({ teacher: "Anita", gender: "female" })).toBe("Anita Ma'am");
    expect(displayName({ teacher: "Ravi", gender: "male" })).toBe("Ravi Sir");
    expect(displayName({ teacher: "Sam", gender: "" })).toBe("Sam");
  });
  it("never doubles a typed title", () => expect(displayName({ teacher: "Anita ma'am", gender: "female" })).toBe("Anita Ma'am"));
  it("upgrades older saved settings", () => {
    const old = { ...base, teacher: "Ravi Sir", gender: undefined } as unknown as typeof base;
    expect(upgradeSettings(old)).toMatchObject({ teacher: "Ravi", gender: "male" });
  });
});

describe("adding classes and subjects", () => {
  it("sorts class 10 after class 9 without duplicates", () => expect(addClass(["9-A", "7-A"], "10", "B")).toEqual(["7-A", "9-A", "10-B"]));
  it("keeps one copy of a class", () => expect(sortClasses(["8-A", "8-A"])).toEqual(["8-A"]));
  it("tidies and de-duplicates subjects", () => {
    expect(addSubject(["Science"], "  computer   science ", [])).toEqual(["Computer Science", "Science"]);
    expect(addSubject(["Science"], "SCIENCE", ["Science"])).toEqual(["Science"]);
    expect(addSubject([], "maths", ["Mathematics"])).toEqual(["Mathematics"]);
  });
});

describe("speech understands what the teacher added", () => {
  it("reads a new class and section", () => expect(parseContext("class 10 section E unit test 1")).toMatchObject({ className: "10", section: "E" }));
  it("reads a custom subject over the shorter built-in one", () => expect(parseContext("class 8 A computer science unit test 1", ["Computer Science"]).subject).toBe("Computer Science"));
  it("still reads plain science", () => expect(parseContext("class 8 A science", ["Computer Science"]).subject).toBe("Science"));
  it("does not turn a new subject into a student", () => {
    const out = parseTranscript("Class 8 A Sanskrit 25 marks test unit test 1. Rahul got 18", A, "assessment", ["Sanskrit"]);
    expect(out.context.subject).toBe("Sanskrit");
    expect(out.heard.map((h) => h.spokenName)).toEqual(["Rahul"]);
  });
  it("accepts a custom subject as an answer", () => expect(applyAnswer({}, "subject", "sanskrit", ["Sanskrit"]).subject).toBe("Sanskrit"));
  it("never offers another class's students for an empty class", () => {
    const draft = { kind: "class", context: { className: "10", section: "A" } } as Parameters<typeof draftRoster>[0];
    expect(draftRoster(draft, data)).toEqual([]);
  });
});

describe("unticking a choice", () => {
  it("keeps one the teacher added", () => expect(toggleChoice(["10-A", "8-A"], [], "10-A", ["8-A"])).toEqual({ mine: ["8-A"], own: ["10-A"] }));
  it("does not copy built-in ones", () => expect(toggleChoice(["8-A"], [], "8-A", ["8-A"])).toEqual({ mine: [], own: [] }));
});
