"use client";
import { RollName } from "@/components/RollName";
import { AskVoca } from "@/components/AskVoca";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Brand } from "@/components/Brand";
import { Item, Line } from "@/components/Item";
import { Segments } from "@/components/Segments";
import { TestItem } from "@/components/TestItem";
import { Tiles } from "@/components/Tiles";
import { TrendPanel } from "@/components/TrendPanel";
import { average, bySubject, commonDifficulties, history, needsAttention, studentsWithDifficulty, testTrend } from "@/lib/insights";
import { sortClasses } from "@/lib/classes";
import { useStore } from "@/lib/store";

const VIEWS = ["list", "help", "insights", "tests"] as const;
type View = (typeof VIEWS)[number];
const TABS = [["list", "Students"], ["insights", "Class report"], ["tests", "Tests"]] as const;

/** Everything about students: the list, who needs help, the class report and tests. */
export default function StudentsPage() {
  const { data } = useStore();
  const classes = sortClasses([...data.students.map((s) => `${s.className}-${s.section}`), ...data.settings.classes]);
  const [cls, setCls] = useState(data.settings.classes.find((c) => classes.includes(c)) ?? classes[0]);
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");

  // remember the chosen class and view when coming back from a profile
  useEffect(() => {
    const wanted = new URLSearchParams(location.search);
    const v = wanted.get("view") as View | null, c = wanted.get("class");
    if (v && VIEWS.includes(v)) setView(v);
    if (c && (c === "all" || classes.includes(c))) setCls(c);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const show = (v: View, c = cls) => { setView(v); setCls(c); window.history.replaceState(null, "", `?view=${v}&class=${c}`); };

  const chosen = (key: string) => (cls === "all" ? data.settings.classes.includes(key) : key === cls);
  const students = data.students.filter((s) => chosen(`${s.className}-${s.section}`)).sort((a, b) => a.className.localeCompare(b.className) || a.section.localeCompare(b.section) || a.rollNo - b.rollNo);
  const points = students.flatMap((s) => history(data, s.id));
  const help = needsAttention(data, students);
  const tests = data.assessments.filter((a) => chosen(`${a.className}-${a.section}`)).sort((a, b) => b.date.localeCompare(a.date) || a.subject.localeCompare(b.subject));
  const classAverage = average(points.flatMap((p) => p.percent ?? []));
  // a search looks through every class, not only the one selected
  const searching = query.trim().length > 0;
  const found = searching ? data.students.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase())) : students;

  return (
    <div className="space-y-4">
      <Brand />
      <h1 className="h1">Students</h1>
      <AskVoca />
      <Segments label="Class" options={[["all", "All my classes"] as const, ...classes.map((c) => [c, `Class ${c.replace("-", " ")}`] as const)]} value={cls} onChange={(c) => show(view, c)} />
      <Tiles active={view === "tests" ? null : view} onPick={(id) => show(id as View)} tiles={[
        { id: "insights", value: classAverage === null ? "–" : `${classAverage}%`, label: "Class average", tint: "!bg-lime/45" },
        { id: "help", value: help.length, label: "Need help", tint: "!bg-peach/70" },
        { id: "list", value: students.length, label: "All students", tint: "!bg-lilac/40" },
      ]} />
      <div className="item flex !rounded-full p-1" role="tablist">
        {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={view === id} className={`min-h-11 flex-1 rounded-full text-sm font-medium ${view === id ? "bg-ink text-white" : "text-black/60"}`} onClick={() => show(id)}>{label}</button>)}
      </div>

      {view === "list" && (
        <section className="space-y-2">
          <input className="field" placeholder="Search all classes by name" aria-label="Search students" value={query} onChange={(e) => setQuery(e.target.value)} />
          {found.map((s) => {
            const avg = average(history(data, s.id).flatMap((p) => p.percent ?? []));
            return <Item key={s.id} href={`/students/${s.id}`} lead={<Avatar name={s.name} size="h-10 w-10 text-xs" />} title={<RollName student={s} />}
              sub={[cls === "all" || searching ? `${s.className} ${s.section}` : "", help.some((h) => h.student.id === s.id) ? "Needs help" : ""].filter(Boolean).join(" · ")} right={<b>{avg === null ? "New" : `${avg}%`}</b>} />;
          })}
          {!found.length && <p className="item p-4 text-sm">{students.length ? "No student with that name." : "No students yet. Add them in Settings."}</p>}
        </section>
      )}

      {view === "help" && (
        <section className="space-y-2">
          <h2 className="h2">Students who need help</h2>
          <p className="text-xs text-black/55">Their latest mark is below 50%, or fell by 15 points or more.</p>
          {help.map(({ student, reasons }) => (
            <Item key={student.id} lead={<Avatar name={student.name} size="h-10 w-10 text-xs" />} title={<RollName student={student} />} sub={`Class ${student.className} ${student.section} · ${reasons.length} subject${reasons.length > 1 ? "s" : ""}`}>
              {reasons.map((r) => <Line key={r} left={r} />)}
              <Line href={`/students/${student.id}`} left={<b>Open student page →</b>} />
            </Item>
          ))}
          {!help.length && <p className="item p-4 text-sm">No one needs help right now.</p>}
        </section>
      )}

      {view === "insights" && (
        <section className="space-y-2">
          <TrendPanel caption="Class average, latest test" points={testTrend(points)} />
          <h2 className="h2 pt-2">Subjects</h2>
          {bySubject(points).map((g) => (
            <Item key={`${cls}-${g.subject}`} title={g.subject} sub="Tap to see each test" right={<b>{g.average ?? "–"}%</b>}>
              {testTrend(g.points).map((t) => <Line key={t.label} left={t.label} right={`${t.value}%`} />)}
            </Item>
          ))}
          <h2 className="h2 pt-2">What the class finds hard</h2>
          {commonDifficulties(data, students).slice(0, 5).map((d) => (
            <Item key={`${cls}-${d.subject}-${d.topic}`} title={<span className="capitalize">{d.topic}</span>} sub={d.subject} right={`${d.count} students`}>
              {studentsWithDifficulty(data, students, d.subject, d.topic).map((s) => <Line key={s.id} href={`/students/${s.id}`} left={<RollName student={s} />} right="→" />)}
            </Item>
          ))}
          {!points.length && <p className="item p-4 text-sm">No marks saved for this class yet.</p>}
        </section>
      )}

      {view === "tests" && (
        <section className="space-y-2">
          {tests.map((a) => <TestItem key={a.id} test={a} />)}
          {!tests.length && <p className="item p-4 text-sm">No tests saved for this class yet.</p>}
        </section>
      )}
    </div>
  );
}
