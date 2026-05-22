export interface VocabularyItem {
  word: string;
  partOfSpeech: string;
  phonetic: string;
  definition: string;
  example: string;
}

export interface GrammarItem {
  phrase: string;
  explanation: string;
}

export interface SentenceAnalysis {
  sentence: string;
  translation: string;
  ipa: string; // Phonetic transcription
  grammarBreakdown: GrammarItem[];
  vocabulary: VocabularyItem[];
  patentConceptExplanation?: string; // Explain "species" vs "genus" in patent law
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple-choice' | 'true-false' | 'fill-blank';
  options?: string[]; // For multiple choice or true-false
  correctAnswer: string; // Correct answer or exact text
  explanation: string;
}

export interface RelatedSentence {
  id: string;
  sentence: string;
  translation: string;
  keyVocabulary: string[];
  explanation: string;
}
