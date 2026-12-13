import { describe, expect, it } from "vitest";
import { describeDraft, recentActivity } from "@/lib/activity";
import { newDraft } from "@/lib/nlu/dialog";
import { seedData } from "@/lib/seed";

const data = seedData();

describe("home lists", () => {
  it("lists tests and meetings by category, newest first", () => {
    const list = recentActivity(data);
    expect(new Set(list.map((a) => a.category))).toEqual(new Set(["test", "meeting"]));
    expect(list.map((a) => a.date)).toEqual(list.map((a) => a.date).sort().reverse());
  });
  it("names a draft from what was understood, not from its words", () => {
    const d = { ...newDraft("class"), transcript: "Class 8 A maths, Unit Test 2. Rahul got 18. Priya got 22." };
    expect(describeDraft(d, data)).toMatchObject({ category: "test", title: "Unit Test 2 · Class 8A" });
  });
});
