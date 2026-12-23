export type WordPriority = "P0" | "P1" | "P2";

export type SelfAssessmentStatus =
  | "unclassified"
  | "active"
  | "passive"
  | "unknown";

export type ITSkillDimension =
  | "reading"
  | "listening"
  | "pronunciation"
  | "collocation"
  | "activeSentence"
  | "interview"
  | "meeting";

export const itSkillDimensions: { id: ITSkillDimension; zh: string; en: string }[] = [
  { id: "reading", zh: "阅读识别", en: "Reading Recognition" },
  { id: "listening", zh: "听力理解", en: "Listening Comprehension" },
  { id: "pronunciation", zh: "发音练习", en: "Pronunciation Practice" },
  { id: "collocation", zh: "固定搭配", en: "Collocations" },
  { id: "activeSentence", zh: "主动造句", en: "Active Sentence Building" },
  { id: "interview", zh: "面试应用", en: "Interview Application" },
  { id: "meeting", zh: "会议应用", en: "Meeting Application" },
];

export interface ITCategory {
  id: string;
  code: string;
  nameEn: string;
  nameZh: string;
  week: number;
  description: string;
  count: number;
  wordIds: string[];
}

export interface ITCollocation {
  en: string;
  zh: string;
}

export interface ITExample {
  en: string;
  zh: string;
  context?: string;
}

export interface ITSimilarWord {
  word: string;
  difference: string;
}

export interface ITCommonMistake {
  wrong: string;
  correct: string;
  explanation: string;
}

export interface ITWordExtension {
  wordId: string;
  word: string;
  categoryId: string;
  categoryName: string;
  listId: string;
  englishDefinition: string;
  priority: WordPriority;
  scenarios: string[];
  inflections: string[];
  collocations: ITCollocation[];
  examples: ITExample[];
  similarWords: ITSimilarWord[];
  commonMistakes: ITCommonMistake[];
  mnemonic: string;
  techBackground: string;
  relatedWordIds: string[];
  imagePrompt: string;
  dialogueIds: string[];
  scenarioIds: string[];
  interviewIds: string[];
  meetingIds: string[];
  studyPlanDay: number;
  studyPlanWeek: number;
}

export interface ITInterviewQuestion {
  id: string;
  role:
    | "Senior Software Engineer"
    | "Cloud Infrastructure Engineer"
    | "Senior DevOps Engineer"
    | "Site Reliability Engineer"
    | "Cloud Architect"
    | "Technical Lead";
  topic: string;
  questionEn: string;
  questionZh: string;
  shortAnswerEn: string;
  detailedAnswerEn: string;
  answerZh: string;
  targetWordIds: string[];
  coreCollocations: ITCollocation[];
  followUps: { en: string; zh: string }[];
  tips: string[];
  commonMistakes: string[];
  customizableNote: string;
}

export type ITMeetingTaskType =
  | "yesterday_report"
  | "today_plan"
  | "report_blocker"
  | "clarify_requirements"
  | "polite_disagreement"
  | "technical_risk"
  | "network_incident"
  | "cross_team_coordination"
  | "change_request"
  | "meeting_summary";

export interface ITMeetingTask {
  id: string;
  taskType: ITMeetingTaskType;
  taskTypeZh: string;
  titleEn: string;
  titleZh: string;
  context: string;
  yourRole: string;
  partnerRole: string;
  partnerPromptEn: string;
  partnerPromptZh: string;
  referenceResponseEn: string;
  referenceResponseZh: string;
  targetWordIds: string[];
  keyExpressions: ITCollocation[];
  checklist: string[];
}

export type ITQuizQuestionType =
  | "en_to_zh"
  | "zh_to_en"
  | "collocation_fill"
  | "context_fill"
  | "sentence_translation"
  | "term_distinction"
  | "listening_comprehension"
  | "meeting_comprehension"
  | "interview_response"
  | "incident_explanation";

export interface ITQuizQuestion {
  id: string;
  listId: string;
  categoryId: string;
  type: ITQuizQuestionType;
  typeZh: string;
  mode: "choice" | "open";
  promptEn: string;
  promptZh: string;
  passage: string;
  transcript: { speaker: "1" | "2"; en: string; zh: string }[];
  options: string[];
  answer: number;
  referenceAnswer: string;
  rubric: string[];
  translation: string;
  explanation: string;
  testedWordIds: string[];
  difficulty: "B1" | "B2" | "C1";
}

export interface ITStudyPlanDay {
  day: number;
  week: number;
  dayOfWeek: number;
  type: "new_words" | "scenario_integration" | "review_test";
  title: string;
  minutes: number;
  focusCategories: string[];
  wordIds: string[];
  tasks: string[];
}

export interface ITStudyPlanWeek {
  week: number;
  title: string;
  categories: string[];
  wordCount: number;
  wordIds: string[];
}

export interface ITStudyPlan {
  schemaVersion: 1;
  totalDays: 28;
  dailyMinutes: 45;
  reviewIntervals: number[];
  baselineSelfTest: {
    tested: number;
    total: number;
    activeUsable: number;
    passiveRecognized: number;
    unknown: number;
    targetFocusCount: number;
    defaultWordStatus: SelfAssessmentStatus;
    note: string;
  };
  weeks: ITStudyPlanWeek[];
  days: ITStudyPlanDay[];
}

export interface ImageGenerationTask {
  wordId: string;
  word: string;
  category: string;
  imagePrompt: string;
  negativePrompt: string;
  expectedFilename: string;
  expectedAspectRatio: "21:9";
  expectedDimensions: "2100x900";
  expectedFormat: "webp";
  visualConcept: string;
  status: "pending";
}
