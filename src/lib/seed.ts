import type { Assessment, AssessmentRecord, Data, Meeting, Student } from "./types";

const ROSTERS: Record<string, string> = {
  "7-A": "Aditi Rao,Arjun Pillai,Bhavya Jain,Dev Malhotra,Farhan Ali,Gauri Joshi,Harsh Yadav,Ishita Bose,Kabir Khan,Meera Menon,Nikhil Reddy,Tanvi Kulkarni",
  "8-A": "Rahul Sharma,Priya Nair,Riya Gupta,Ananya Iyer,Ananya Das,Vikram Singh,Sneha Patil,Mohammed Irfan,Kavya Shetty,Rohan Das,Pooja Kumari,Siddharth Hegde,Zoya Sheikh,Aman Tiwari",
  "8-B": "Aarav Mehta,Aarav Singh,Diya Chatterjee,Imran Qureshi,Lakshmi Narayanan,Manish Kumar,Neha Verma,Omkar Jadhav,Simran Kaur,Yash Agarwal",
  "9-A": "Abhishek Mishra,Anjali Thakur,Deepak Chauhan,Fatima Begum,Gurpreet Gill,Keerthi Subramanian,Naveen Gowda,Payal Saxena,Rajesh Mahato,Sanjana Bhat,Tushar Pandey,Varun Nambiar,Ritu Choudhary",
};

const TOPICS: Record<string, string[]> = {
  Mathematics: ["algebra", "geometry", "fractions", "word problems", "mensuration"],
  Science: ["diagrams", "chemical reactions", "numericals", "biology concepts", "lab work"],
  English: ["grammar", "reading comprehension", "essay writing", "spelling", "vocabulary"],
  Hindi: ["grammar", "essay writing", "reading", "poetry", "spelling"],
};
const NOTES = ["Participates actively in class", "Homework is often incomplete", "Asks good questions", "Quiet in class but attentive", "Gets distracted easily", "Helps classmates", "Very regular and sincere"];
const TESTS = [
  { title: "Unit Test 1", date: "2026-07-10" },
  { title: "Mid Term", date: "2026-09-18" },
  { title: "Class Test 3", date: "2026-10-23" },
];

/** Small deterministic generator, so every judge sees the same school. */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

export function seedData(): Data {
  const students: Student[] = [];
  for (const [key, list] of Object.entries(ROSTERS)) {
    const [className, section] = key.split("-");
    list.split(",").forEach((name, i) => students.push({ id: `S${className}${section}${String(i + 1).padStart(2, "0")}`, name, className, section, rollNo: i + 1 }));
  }
  const random = rng(42);
  const assessments: Assessment[] = [];
  const records: AssessmentRecord[] = [];
  const profile = new Map(students.map((s) => [s.id, { ability: 0.45 + random() * 0.45, drift: (random() - 0.45) * 0.12, weak: Math.floor(random() * 5), strong: Math.floor(random() * 5), note: Math.floor(random() * NOTES.length) }]));

  for (const key of Object.keys(ROSTERS)) {
    const [className, section] = key.split("-");
    for (const subject of Object.keys(TOPICS)) {
      TESTS.forEach((test, t) => {
        const a: Assessment = { id: `A-${key}-${subject.slice(0, 3)}-${t}`, className, section, subject, title: test.title, maxMarks: t === 1 ? 50 : 25, date: test.date };
        assessments.push(a);
        for (const s of students.filter((x) => x.className === className && x.section === section)) {
          const p = profile.get(s.id)!;
          const score = Math.min(0.98, Math.max(0.2, p.ability + p.drift * t + (random() - 0.5) * 0.14));
          const topics = TOPICS[subject];
          const strong = topics[(p.strong + (p.strong === p.weak ? 1 : 0)) % 5];
          records.push({
            id: `R-${a.id}-${s.id}`, assessmentId: a.id, studentId: s.id, marks: Math.round(score * a.maxMarks), absent: false,
            strengths: score > 0.55 ? [`Good understanding of ${strong}`] : [],
            improvements: score < 0.85 ? [`Needs to improve ${topics[p.weak]}`] : [],
            observations: t === 2 && random() > 0.4 ? [NOTES[p.note]] : [],
          });
        }
      });
    }
  }

  const meetings: Meeting[] = [{
    id: "M-seed-1", studentId: "S8A01", date: "2026-10-30", home: [],
    progress: ["Maths scores have been steady across the term"], strengths: ["Confident while solving algebra on the board"],
    concerns: ["Mother mentioned that Rahul spends long hours on the mobile phone"], feedback: ["Suggested daily geometry practice for 20 minutes"],
    actions: ["Parents agreed to limit screen time on school days"], followUps: ["Meet again after the next unit test"],
  }];

  return {
    version: 1,
    settings: { teacher: "Anita", gender: "female", classes: ["8-A", "8-B", "7-A"], subjects: ["Mathematics", "Science"], language: "en-IN", demo: false },
    students, assessments, records, meetings, sessions: [], drafts: [],
  };
}
