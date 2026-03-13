export interface Lecture {
  id: number;
  title: string;
  content: string;
  summary: string;
  notes: string; // JSON stringified
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  completed: number;
  due_date: string;
  created_at: string;
}

export interface Flashcard {
  id: number;
  lecture_id: number;
  front: string;
  back: string;
  interval: number;
  ease_factor: number;
  repetitions: number;
  next_review: string;
}

export interface QuizItem {
  question: string;
  options: string[];
  answer: string;
}

export interface KeyConcept {
  concept: string;
  definition: string;
}

export interface ChartDataItem {
  name: string;
  value: number;
}
