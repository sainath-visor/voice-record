import type { Student } from "@/lib/types";

/** A child as every list shows them: roll number, then name. */
export function RollName({ student }: { student: Pick<Student, "name" | "rollNo"> }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 align-middle">
      <span className="min-w-6 shrink-0 rounded-md bg-black/5 px-1 text-center text-xs font-semibold tabular-nums text-black/55"><span className="sr-only">Roll </span>{student.rollNo}</span>
      <span className="min-w-0 break-words">{student.name}</span>
    </span>
  );
}
