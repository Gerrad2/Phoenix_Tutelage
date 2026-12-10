export type SubjectProgress = {
  name: string;
  topic: string;
  progress: number;
  accent: "blue" | "cyan" | "indigo" | "teal";
};

export type StudyTask = {
  title: string;
  time: string;
  done: boolean;
};

export const subjectProgress: SubjectProgress[] = [
  { name: "Mathematics", topic: "Quadratic equations", progress: 68, accent: "blue" },
  { name: "English", topic: "Comprehension", progress: 52, accent: "cyan" },
  { name: "Physics", topic: "Motion and forces", progress: 43, accent: "indigo" },
  { name: "Chemistry", topic: "Chemical reactions", progress: 37, accent: "teal" },
];

export const studyTasks: StudyTask[] = [
  { title: "Solve 10 algebra questions", time: "15 min", done: false },
  { title: "Review Quadratic Equations, lesson 7", time: "20 min", done: false },
  { title: "Try a Chemistry visual experiment", time: "25 min", done: false },
];
