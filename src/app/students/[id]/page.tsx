"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { Item, Line } from "@/components/Item";
import { ShareWithParent } from "@/components/ShareWithParent";
import { Segments } from "@/components/Segments";
import { Tiles } from "@/components/Tiles";
import { TrendPanel } from "@/components/TrendPanel";
import { RecordEditor } from "@/components/RecordEditor";
import { deleteMeeting, forgetAlias, moveMeeting } from "@/lib/records";
import { MeetingSummary } from "@/components/session/MeetingSummary";
import { average, bySubject, history, testTrend, topicPatterns, topicsIn, type Point } from "@/lib/insights";
import { useStore } from "@/lib/store";

const score = (p: Point) => (p.record.absent ? "Absent" : p.marks === null ? "No marks" : p.max ? `${p.marks}/${p.max}` : `${p.marks} marks`);
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function StudentProfile() {
  const { id } = useParams<{ id: string }>();
  const { data, update } = useStore();
  const [subject, setSubject] = useState("All");
  const [detail, setDetail] = useState<string | null>(null);
  const student = data.students.find((s) => s.id === id);
  if (!student) return <p className="item p-4">This student was not found. <Link className="font-semibold underline" href="/students">Back to students</Link></p>;
  const points = history(data, id);
  const subjects = bySubject(points);
  const shown = subject === "All" ? points : points.filter((p) => p.subject === subject);
  const newest = [...shown].reverse();
  const { recurring, improved } = topicPatterns(points);
  const meetings = data.meetings.filter((m) => m.studentId === id).reverse();
  const latest = [...points].reverse().find((p) => p.percent !== null);
  const overall = average(points.flatMap((p) => p.percent ?? []));
  const feedback = (pick: "strengths" | "improvements" | "steps" | "observations") =>
    [...new Map([...newest].flatMap((p) => (p.record[pick] ?? []).map((text) => [text.toLowerCase(), { text, from: `${p.subject}, ${p.title}` }] as const))).values()];
  const mentions = (name: string, topic: string) => points.filter((p) => p.subject === name && [...p.record.improvements, ...p.record.strengths].flatMap(topicsIn).includes(topic));

  return (
    <div className="space-y-4">
      <Link href={`/students?view=list&class=${student.className}-${student.section}`} className="chip"><Icon name="back" /> Students</Link>
      <div className="flex items-center gap-4">
        <Avatar name={student.name} size="h-20 w-20 text-2xl" />
        <div><h1 className="h1">{student.name}</h1><p className="text-sm text-black/55">Class {student.className} {student.section} · Roll {student.rollNo}</p></div>
      </div>
      {Boolean(student.aliases?.length) && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-black/55">Also heard as
          {student.aliases!.map((a) => <button type="button" key={a} className="chip !min-h-8 !text-xs capitalize" aria-label={`Forget “${a}”`} onClick={() => update((d) => forgetAlias(d, id, a))}>{a} ✕</button>)}
        </p>
      )}
      <Tiles active={detail} onPick={(x) => setDetail(detail === x ? null : x)} tiles={[
        { id: "average", value: overall === null ? "–" : `${overall}%`, label: "Average", tint: "!bg-lime/45" },
        { id: "latest", value: latest ? `${latest.percent}%` : "–", label: "Last mark", tint: "!bg-peach/70" },
        { id: "tests", value: points.length, label: "Tests", tint: "!bg-lilac/40" },
      ]} />
      <ShareWithParent student={student} />
      {detail && (
        <section className="item px-4 py-2 text-sm">
          {detail === "average" && subjects.map((g) => <Line key={g.subject} left={g.subject} right={g.average === null ? "–" : `${g.average}%`} />)}
          {detail === "latest" && latest && <Line left={<>{latest.subject} · {latest.title}<span className="block text-xs text-black/55">{day(latest.date)}</span></>} right={score(latest)} />}
          {detail === "tests" && [...points].reverse().map((p) => <Line key={p.recordId} left={`${p.subject} · ${p.title}`} right={score(p)} />)}
          {!points.length && <p className="py-2">No tests saved yet.</p>}
        </section>
      )}

      <Segments label="Subject" options={["All", ...subjects.map((g) => g.subject)].map((x) => [x, x] as const)} value={subject} onChange={setSubject} />
      <TrendPanel caption={`${subject === "All" ? "All subjects" : subject}, latest test`} points={testTrend(shown)} />

      {(recurring.length > 0 || improved.length > 0) && (
        <section className="space-y-2">
          <h2 className="h2">Things to notice</h2>
          {[...recurring.map((r) => ({ ...r, text: "Often finds this hard", tone: "bg-peach" })), ...improved.map((r) => ({ ...r, text: "Getting better", tone: "bg-lime" }))].map((r) => (
            <Item key={r.subject + r.topic + r.text} lead={<span className={`h-3 w-3 shrink-0 rounded-full ${r.tone}`} />} title={<span className="capitalize">{r.topic}</span>} sub={`${r.text} · ${r.subject}`}>
              {mentions(r.subject, r.topic).map((p) => <Line key={p.recordId} left={<>{p.title}<span className="block text-xs text-black/55">{[...p.record.strengths, ...p.record.improvements].filter((t) => topicsIn(t).includes(r.topic)).join(". ")}</span></>} right={score(p)} />)}
            </Item>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="h2">Teacher notes</h2>
        {([["strengths", "Done well", "bg-lime"], ["improvements", "Not done well", "bg-lilac"], ["steps", "How to improve", "bg-peach"], ["observations", "Other notes", "bg-white"]] as const).map(([key, title, tone]) => (
          <Item key={key} lead={<span className={`h-3 w-3 shrink-0 rounded-full ${tone}`} />} title={title} right={<b>{feedback(key).length}</b>}>
            {feedback(key).map((x) => <Line key={x.text} left={<>{x.text}<span className="block text-xs text-black/55">{x.from}</span></>} />)}
            {!feedback(key).length && <p>Nothing noted yet.</p>}
          </Item>
        ))}
      </section>

      {meetings.length > 0 && (
        <section className="space-y-2">
          <h2 className="h2">Parent meetings</h2>
          {meetings.map((m, i) => (
            <Item key={m.id} title="Parent meeting" sub={day(m.date)} startOpen={i === 0}>
              <MeetingSummary meeting={m} />
              <select className="field mt-2" aria-label="Move this meeting to another student" value="" onChange={(e) => {
                const to = data.students.find((s) => s.id === e.target.value);
                if (to && confirm(`Move this meeting to ${to.name}?`)) update((d) => moveMeeting(d, m.id, to.id));
              }}>
                <option value="">Wrong student? Move to…</option>
                {data.students.filter((s) => s.id !== id && s.className === student.className && s.section === student.section).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <button type="button" className="mt-2 min-h-9 text-xs font-semibold text-red-800 underline" onClick={() => { if (confirm("Delete this meeting summary?")) update((d) => deleteMeeting(d, m.id)); }}>Delete meeting</button>
            </Item>
          ))}
        </section>
      )}

      {data.sessions.some((n) => n.studentIds.includes(id)) && (
        <section className="space-y-2">
          <h2 className="h2">Transcripts</h2>
          {data.sessions.filter((n) => n.studentIds.includes(id)).reverse().map((n) => (
            <Item key={n.id} title={n.title} sub={day(n.date)}>
              <p className="whitespace-pre-line">{n.transcript}</p>
            </Item>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="h2">Past tests</h2>
        {newest.map((p) => {
          const notes = [...p.record.strengths, ...p.record.improvements, ...(p.record.steps ?? []), ...p.record.observations];
          return (
            <Item key={p.recordId} title={`${p.subject} · ${p.title}`} sub={day(p.date)} right={<b>{score(p)}</b>}>
              {notes.length ? notes.map((n) => <Line key={n} left={n} />) : <p>No notes for this test.</p>}
              {data.records.filter((r) => r.id === p.recordId).map((r) => <RecordEditor key={r.id} record={r} max={p.max ?? 0} />)}
            </Item>
          );
        })}
        {!newest.length && <p className="item p-4 text-sm">No tests saved yet.</p>}
      </section>
    </div>
  );
}
