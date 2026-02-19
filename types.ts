
export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  hasAudio?: boolean;
}

export interface FileData {
  name: string;
  type: string;
  data: string;
  isImageOrPdf: boolean;
}

export enum TutorLevel {
  BEGINNER = 'Beginner',
  INTERMEDIATE = 'Intermediate',
  ADVANCED = 'Advanced'
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface MasteryStats {
  score: number;
  quizzesTaken: number;
  topicsMastered: string[];
  lastStudyDate: number;
}

export interface TutoringContext {
  level: TutorLevel;
  goal: string;
  currentDocument?: FileData;
  mastery: MasteryStats;
  theme: 'light' | 'dark';
}
