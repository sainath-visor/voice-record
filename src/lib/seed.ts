import type { Assessment, AssessmentRecord, Data, Meeting, Student } from "./types";

const ROSTERS: Record<string, string> = {
  "7-A": "Aditi Rao,Arjun Pillai,Bhavya Jain,Dev Malhotra,Farhan Ali,Gauri Joshi,Harsh Yadav,Ishita Bose,Kabir Khan,Meera Menon,Nikhil Reddy,Tanvi Kulkarni",
  "8-A": "Rahul Sharma,Priya Nair,Riya Gupta,Ananya Iyer,Ananya Das,Vikram Singh,Sneha Patil,Mohammed Irfan,Kavya Shetty,Rohan Das,Pooja Kumari,Siddharth Hegde,Zoya Sheikh,Aman Tiwari",
  "8-B": "Aarav Mehta,Aarav Singh,Diya Chatterjee,Imran Qureshi,Lakshmi Narayanan,Manish Kumar,Neha Verma,Omkar Jadhav,Simran Kaur,Yash Agarwal",
  "9-A": "Abhishek Mishra,Anjali Thakur,Deepak Chauhan,Fatima Begum,Gurpreet Gill,Keerthi Subramanian,Naveen Gowda,Payal Saxena,Rajesh Mahato,Sanjana Bhat,Tushar Pandey,Varun Nambiar,Ritu Choudhary",
};

const progress = (topic: string, n: number) => {
  const Topic = topic[0].toUpperCase() + topic.slice(1);
  return [`Has clearly improved in ${topic}`, `${Topic} is much better than before`, `Showing good progress in ${topic}`][n % 3];
};

// Comments are written per subject and topic, so an English record never talks about a Maths skill.
// Each topic has several ways of saying it, so classmates do not read the same line.
type Phrases = Record<string, { good: string[]; work: string[] }>;
const PHRASES: Record<string, Phrases> = {
  Mathematics: {
    algebra: { good: ["Solves algebra equations correctly", "Confident with algebra identities", "Shows every step clearly in algebra"], work: ["Makes sign errors in algebra", "Needs to practise forming algebra equations", "Skips steps in algebra and loses marks"] },
    geometry: { good: ["Draws neat geometry constructions", "Writes geometry proofs with proper reasons", "Applies angle properties well in geometry"], work: ["Needs to give reasons in geometry proofs", "Mixes up angle properties in geometry", "Geometry constructions need more care"] },
    fractions: { good: ["Handles fractions quickly and accurately", "Simplifies fractions without mistakes", "Clear about operations on fractions"], work: ["Struggles to add unlike fractions", "Needs to simplify fractions fully", "Confuses division of fractions"] },
    "word problems": { good: ["Reads word problems carefully and sets them up well", "Solves multi-step word problems", "Explains the method in word problems"], work: ["Finds it hard to turn word problems into equations", "Leaves the longer word problems unfinished", "Needs to read word problems twice before solving"] },
    mensuration: { good: ["Remembers mensuration formulas and uses them well", "Accurate with area and volume in mensuration", "Writes units correctly in mensuration"], work: ["Mixes up area and perimeter formulas in mensuration", "Forgets units in mensuration answers", "Needs to revise volume formulas in mensuration"] },
  },
  Science: {
    diagrams: { good: ["Draws well-labelled diagrams", "Diagrams are neat and accurate", "Uses diagrams to explain answers"], work: ["Diagrams are missing labels", "Needs to practise the cell and organ diagrams", "Draws diagrams in a hurry"] },
    "chemical reactions": { good: ["Writes chemical reactions correctly", "Clear about types of chemical reactions", "Balances chemical reactions confidently"], work: ["Needs to practise balancing chemical reactions", "Confuses reactants and products in chemical reactions", "Leaves chemical reactions incomplete"] },
    numericals: { good: ["Solves numericals with correct units", "Picks the right formula for numericals", "Accurate in physics numericals"], work: ["Forgets units in numericals", "Needs more practice with numericals", "Knows the formula but slips in numericals"] },
    "biology concepts": { good: ["Explains biology concepts in own words", "Strong recall of biology concepts", "Links biology concepts to daily life"], work: ["Needs to revise biology concepts", "Mixes up terms in biology concepts", "Memorises biology concepts without understanding them"] },
    "lab work": { good: ["Careful and methodical in lab work", "Records lab work observations well", "Takes the lead during lab work"], work: ["Lab work record is incomplete", "Needs to follow the steps during lab work", "Has to write conclusions for lab work"] },
  },
  English: {
    grammar: { good: ["Uses grammar correctly in written answers", "Good command of tenses and grammar", "Very few grammar errors"], work: ["Makes tense errors in grammar", "Needs to practise subject-verb agreement in grammar", "Grammar mistakes in longer answers"] },
    "reading comprehension": { good: ["Answers reading comprehension in own words", "Picks up the main idea in reading comprehension", "Handles inference questions in reading comprehension"], work: ["Copies lines from the passage in reading comprehension", "Misses inference questions in reading comprehension", "Needs more time on reading comprehension"] },
    "essay writing": { good: ["Essay writing is well organised", "Brings original ideas to essay writing", "Good paragraphing in essay writing"], work: ["Essay writing needs a clear opening and ending", "Ideas jump around in essay writing", "Keeps essay writing too short"] },
    spelling: { good: ["Consistently correct spelling", "Spells difficult words correctly", "Careful with spelling of new words"], work: ["Spelling of common words needs practice", "Loses marks on spelling", "Needs to proofread for spelling"] },
    vocabulary: { good: ["Uses a wide vocabulary", "Chooses words well, strong vocabulary", "Picks up new vocabulary quickly"], work: ["Needs to build a wider vocabulary", "Repeats the same words, limited vocabulary", "Unsure of vocabulary from the textbook"] },
  },
  Hindi: {
    grammar: { good: ["Strong in Hindi grammar", "Sandhi and samas are clear in grammar", "Very few grammar errors in Hindi"], work: ["Needs to revise sandhi and samas in grammar", "Confuses gender agreement in Hindi grammar", "Grammar rules need regular practice"] },
    "essay writing": { good: ["Expresses ideas well in essay writing", "Uses idioms nicely in essay writing", "Essay writing is well structured"], work: ["Essay writing needs more detail", "Mixes English words into essay writing", "Needs to plan before essay writing"] },
    reading: { good: ["Fluent and clear while reading aloud", "Reading with good expression", "Understands unseen passages on first reading"], work: ["Hesitates over joint letters while reading", "Needs daily reading practice in Hindi", "Reading is slow with unseen passages"] },
    poetry: { good: ["Explains the meaning of poetry well", "Recites poetry with feeling", "Understands imagery in poetry"], work: ["Needs help explaining poetry in own words", "Misses the central idea in poetry", "Has to revise the poetry explanations"] },
    spelling: { good: ["Accurate matras and spelling", "Neat script with correct spelling", "Rarely makes spelling errors in Hindi"], work: ["Frequent matra mistakes in spelling", "Confuses short and long vowels in spelling", "Needs dictation practice for spelling"] },
  },
};
const SUBJECTS = Object.keys(PHRASES);
const NEXT_STEPS = [
  (t: string) => `Practise ${t} for 15 minutes, three days a week`,
  (t: string) => `Redo the ${t} questions from the last paper`,
  (t: string) => `Attend the Saturday revision class for ${t}`,
  (t: string) => `Work through ${t} with a partner in class`,
];
const MATHS_TOPICS: Record<string, string[]> = {
  "7": ["fractions", "algebra", "geometry", "word problems"],
  "8": ["algebra", "geometry", "fractions", "word problems", "mensuration"],
  "9": ["algebra", "geometry", "mensuration", "word problems"],
};

interface Profile {
  /** typical percentage */
  level: number;
  /** change from one test to the next */
  trend?: number;
  /** what the teacher remarks about this child, outside any one topic */
  note: string;
  /** the subject in which the note was made */
  in?: string;
  subjects?: Record<string, { level?: number; strong?: string; weak?: string }>;
}

// The students named in demo mode are kept in step with what the sample voices say about them.
const PROFILES: Record<string, Profile> = {
  "Aditi Rao": { level: 84, note: "Finishes early and checks her answers" },
  "Arjun Pillai": { level: 62, trend: 4, note: "Has started asking doubts after class" },
  "Bhavya Jain": { level: 73, note: "Keeps a very tidy notebook", in: "English" },
  "Dev Malhotra": { level: 48, trend: -2, note: "Often forgets to bring the workbook" },
  "Farhan Ali": { level: 77, note: "Good at explaining answers to his bench partner" },
  "Gauri Joshi": { level: 90, note: "Ready for more challenging questions" },
  "Harsh Yadav": { level: 66, trend: -9, note: "Has seemed tired and distracted since October" },
  "Ishita Bose": { level: 81, note: "Speaks confidently in class discussions", in: "English" },
  "Kabir Khan": { level: 55, trend: 5, note: "Homework is now coming in on time" },
  "Meera Menon": { level: 87, note: "Takes careful notes", in: "Science" },
  "Nikhil Reddy": { level: 59, note: "Rushes through the paper and misses questions" },
  "Tanvi Kulkarni": { level: 70, note: "Shy to answer aloud but written work is good", in: "Hindi" },

  "Rahul Sharma": { level: 72, note: "Enjoys drawing and makes neat figures", in: "Science", subjects: { Mathematics: { level: 72, strong: "algebra", weak: "geometry" } } },
  "Priya Nair": { level: 87, note: "Helps classmates who are stuck", subjects: { Mathematics: { level: 87, strong: "word problems", weak: "mensuration" }, Science: { level: 91, strong: "biology concepts" } } },
  "Riya Gupta": { level: 68, note: "Needs encouragement to attempt the last questions" },
  "Ananya Iyer": { level: 93, note: "Reads well beyond the textbook", in: "English" },
  "Ananya Das": { level: 64, trend: 6, note: "Much more confident this term" },
  "Vikram Singh": { level: 58, note: "Homework is often incomplete", subjects: { Mathematics: { weak: "word problems" }, Science: { level: 66, strong: "diagrams" } } },
  "Sneha Patil": { level: 76, note: "Participates actively in class", subjects: { Mathematics: { strong: "algebra", weak: "geometry" } } },
  "Mohammed Irfan": { level: 80, note: "Asks thoughtful questions", in: "Science" },
  "Kavya Shetty": { level: 63, note: "Attentive but hesitant to ask for help", subjects: { Mathematics: { weak: "fractions" } } },
  "Rohan Das": { level: 57, note: "Loses focus in the last period", subjects: { Mathematics: { weak: "fractions" } } },
  "Pooja Kumari": { level: 71, note: "Very regular, with neat handwriting" },
  "Siddharth Hegde": { level: 74, trend: -10, note: "Missed several classes before the last test" },
  "Zoya Sheikh": { level: 92, note: "Volunteers to solve on the board" },
  "Aman Tiwari": { level: 46, trend: 2, note: "Tries hard and benefits from one-to-one help", subjects: { Mathematics: { weak: "word problems" } } },

  "Aarav Mehta": { level: 82, note: "Quick with mental calculation" },
  "Aarav Singh": { level: 54, note: "Chats during class and misses instructions" },
  "Diya Chatterjee": { level: 89, note: "Writes clear and complete answers", in: "English" },
  "Imran Qureshi": { level: 69, trend: 5, note: "Steady effort is showing results" },
  "Lakshmi Narayanan": { level: 85, note: "Calm and consistent in tests" },
  "Manish Kumar": { level: 44, trend: -3, note: "Has been absent often this month" },
  "Neha Verma": { level: 75, note: "Works well in group activities", in: "Science" },
  "Omkar Jadhav": { level: 65, note: "Curious during experiments but careless on paper", in: "Science" },
  "Simran Kaur": { level: 79, note: "Takes feedback well and corrects mistakes" },
  "Yash Agarwal": { level: 61, trend: -8, note: "Seems less interested than earlier in the year" },

  "Abhishek Mishra": { level: 67, note: "Needs a revision timetable before the boards next year" },
  "Anjali Thakur": { level: 86, note: "Organised and well prepared" },
  "Deepak Chauhan": { level: 49, trend: 3, note: "Attending the remedial class regularly" },
  "Fatima Begum": { level: 91, note: "Explains concepts clearly to others", in: "Science" },
  "Gurpreet Gill": { level: 63, note: "Balancing sports practice with studies" },
  "Keerthi Subramanian": { level: 88, note: "Keen on science competitions", in: "Science" },
  "Naveen Gowda": { level: 56, note: "Understands in class but does not revise at home" },
  "Payal Saxena": { level: 72, trend: 4, note: "Presentation of answers has improved" },
  "Rajesh Mahato": { level: 52, trend: -7, note: "Appears anxious during tests" },
  "Sanjana Bhat": { level: 78, note: "Participates well in discussions", in: "English" },
  "Tushar Pandey": { level: 60, note: "Submits work late but the quality is good" },
  "Varun Nambiar": { level: 83, note: "Likes solving problems in more than one way" },
  "Ritu Choudhary": { level: 74, note: "Quiet and attentive" },
};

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
  const pick = (n: number) => Math.floor(random() * n);
  const assessments: Assessment[] = [];
  const records: AssessmentRecord[] = [];

  for (const key of Object.keys(ROSTERS)) {
    const [className, section] = key.split("-");
    const classmates = students.filter((x) => x.className === className && x.section === section);
    SUBJECTS.forEach((subject, sub) => {
      const topics = subject === "Mathematics" ? MATHS_TOPICS[className] : Object.keys(PHRASES[subject]);
      const tests = TESTS.map((test, t) => ({ id: `A-${key}-${subject.slice(0, 3)}-${t}`, className, section, subject, title: test.title, maxMarks: t === 1 ? 100 : 25, date: test.date }));
      assessments.push(...tests);
      classmates.forEach((s, i) => {
        const p = PROFILES[s.name];
        const own = p.subjects?.[subject];
        // children are rarely equally good at everything
        const level = own?.level ?? p.level + pick(13) - 6;
        const weak = own?.weak ?? topics.filter((x) => x !== own?.strong)[(i + sub * 2 + pick(2)) % (topics.length - (own?.strong ? 1 : 0))];
        const others = topics.filter((x) => x !== weak);
        const strong = own?.strong ?? others[pick(others.length)];
        tests.forEach((a, t) => {
          const percent = Math.min(98, Math.max(28, level + (p.trend ?? 0) * (t - 1) + pick(7) - 3));
          const marks = Math.round((percent / 100) * a.maxMarks);
          const score = (marks / a.maxMarks) * 100;
          const phrases = PHRASES[subject];
          const line = (topic: string, kind: "good" | "work") => phrases[topic][kind][(i + t) % 3];
          // teachers do not write both kinds of remark for every child on every test
          const praise = score >= 75 || (score >= 55 && t !== 1);
          const concern = score < 70 || (score < 85 && t !== 0);
          // some children who were weak in a topic have clearly got better at it by the last test
          const recovered = t === 2 && (p.trend ?? 0) > 3;
          records.push({
            id: `R-${a.id}-${s.id}`, assessmentId: a.id, studentId: s.id, marks, absent: false,
            strengths: recovered ? [progress(weak, sub)] : praise ? [line(strong, "good")] : [],
            improvements: !recovered && concern ? [line(weak, "work")] : [],
            steps: t === 2 && !recovered && concern ? [NEXT_STEPS[(i + sub) % NEXT_STEPS.length](weak)] : [],
            observations: t === 2 && subject === (p.in ?? "Mathematics") ? [p.note] : [],
          });
        });
      });
    });
  }

  const meeting = (id: string, studentId: string, date: string, m: Omit<Meeting, "id" | "studentId" | "date" | "home">): Meeting => ({ id, studentId, date, home: [], ...m });
  const idOf = (name: string) => students.find((s) => s.name === name)!.id;
  const meetings: Meeting[] = [
    meeting("M-seed-1", idOf("Rahul Sharma"), "2026-10-30", {
      progress: ["Maths scores have been steady across the term"], strengths: ["Confident while solving algebra on the board"],
      concerns: ["Mother mentioned that Rahul spends long hours on the mobile phone"], feedback: ["Suggested daily geometry practice for 20 minutes"],
      actions: ["Parents agreed to limit screen time on school days"], followUps: ["Meet again after the next unit test"],
    }),
    meeting("M-seed-2", idOf("Siddharth Hegde"), "2026-10-31", {
      progress: ["Marks dropped in the last class test"], strengths: ["Picks up new topics quickly when present"],
      concerns: ["Father said he was unwell and missed school in October"], feedback: ["Suggested going through the missed chapters two at a time"],
      actions: ["Teacher to share notes for the missed classes"], followUps: ["Check progress in two weeks"],
    }),
    meeting("M-seed-3", idOf("Kabir Khan"), "2026-10-31", {
      progress: ["Test scores have improved since July"], strengths: ["Now completes homework on time"],
      concerns: ["Still hesitates to ask doubts in class"], feedback: ["Praised the effort and suggested revising each weekend"],
      actions: ["Mother will check the homework diary daily"], followUps: ["Review after the next unit test"],
    }),
  ];

  return {
    version: 1,
    settings: { teacher: "Anita", gender: "female", classes: ["8-A", "8-B", "7-A"], subjects: ["Mathematics", "Science"], language: "en-IN", demo: false },
    students, assessments, records, meetings, sessions: [], drafts: [],
  };
}
