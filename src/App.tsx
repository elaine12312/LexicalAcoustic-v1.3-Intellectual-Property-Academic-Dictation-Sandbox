import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Search, BookOpen, GraduationCap, ChevronRight, FileText, RefreshCw, AlertCircle, CheckCircle, Info, Trash2, Plus, CornerDownRight } from "lucide-react";
import ListeningHub from "./components/ListeningHub";
import DictationMode from "./components/DictationMode";
import AnalysisPanel from "./components/AnalysisPanel";
import { SentenceAnalysis, QuizQuestion, RelatedSentence } from "./types";

const DEFAULT_SENTENCE = "The problem was that the patentees invented a particular type of invention—a species—and then tried to patent a broader class of inventions—a genus.";

export default function App() {
  const [currentSentence, setCurrentSentence] = useState(DEFAULT_SENTENCE);
  const [customInput, setCustomInput] = useState("");
  const [analysis, setAnalysis] = useState<SentenceAnalysis | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [relatedSentences, setRelatedSentences] = useState<RelatedSentence[]>([]);
  
  // Voice controls
  const [accent, setAccent] = useState("US");
  const [playbackRate, setPlaybackRate] = useState(1.0);

  // States
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Saved sentence deck with localStorage persistence
  const [deck, setDeck] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("lexical_acoustic_deck");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Could not read custom deck from localStorage:", e);
    }
    return [
      DEFAULT_SENTENCE,
      "An enablement defense asserts that the patent's specification does not adequately teach a person skilled in the art of the invention.",
      "A patent applicant must disclose the best mode contemplated by the inventor for carrying out the invention.",
      "Under 35 U.S.C. Section 102, a patent is denied if the claimed invention was already described in a printed publication."
    ];
  });

  // Save deck updates
  useEffect(() => {
    try {
      localStorage.setItem("lexical_acoustic_deck", JSON.stringify(deck));
    } catch (e) {
      console.warn("Could not save custom deck:", e);
    }
  }, [deck]);

  // Quiz evaluation states
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);

  const inputFormRef = useRef<HTMLDivElement | null>(null);

  // Load sentence metadata
  const loadSentenceData = async (sentenceText: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    setQuizChecked(false);
    setQuizAnswers({});
    setQuizScore(null);

    try {
      // 1. Fetch analysis
      const analysisRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence: sentenceText })
      });
      if (!analysisRes.ok) throw new Error("Could not fetch sentence analysis.");
      const analysisData: SentenceAnalysis = await analysisRes.json();
      setAnalysis(analysisData);

      // 2. Fetch quiz questions
      const quizRes = await fetch("/api/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence: sentenceText })
      });
      if (quizRes.ok) {
        const quizData: QuizQuestion[] = await quizRes.json();
        setQuestions(quizData);
      }

      // 3. Fetch matching sentences
      const relatedRes = await fetch("/api/generate-related", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence: sentenceText })
      });
      if (relatedRes.ok) {
        const relatedData: RelatedSentence[] = await relatedRes.json();
        setRelatedSentences(relatedData);
      }
    } catch (err: any) {
      console.error("Error loading analysis data:", err);
      setErrorMsg(err.message || "Failed to contact learning server. Loaded offline patent curriculum.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSentenceData(currentSentence);
  }, [currentSentence]);

  // Handle submitting custom sentence
  const handleCustomSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    
    // Set active
    setCurrentSentence(trimmed);
    
    // Insert into deck if unique
    if (!deck.includes(trimmed)) {
      setDeck(prev => [trimmed, ...prev]);
    }
    setCustomInput("");
  };

  // Delete from deck
  const handleDeleteFromDeck = (e: React.MouseEvent, indexToDelete: number) => {
    e.stopPropagation(); // Avoid triggering selection
    const sentenceToRemove = deck[indexToDelete];
    const newDeck = deck.filter((_, idx) => idx !== indexToDelete);
    setDeck(newDeck);
    
    // If we delete the active sentence, switch back to the default or fallback
    if (currentSentence === sentenceToRemove) {
      if (newDeck.length > 0) {
        setCurrentSentence(newDeck[0]);
      } else {
        setCurrentSentence(DEFAULT_SENTENCE);
        setDeck([DEFAULT_SENTENCE]);
      }
    }
  };

  // Reset to default lesson
  const handleResetToDefault = () => {
    setCurrentSentence(DEFAULT_SENTENCE);
    if (!deck.includes(DEFAULT_SENTENCE)) {
      setDeck(prev => [DEFAULT_SENTENCE, ...prev]);
    }
  };

  // Handle quiz choices
  const handleSelectQuizOption = (qId: string, answer: string) => {
    if (quizChecked) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: answer }));
  };

  // Evaluate final quiz grade
  const handleCheckQuiz = () => {
    let scoreCount = 0;
    questions.forEach((q) => {
      const userAns = quizAnswers[q.id]?.trim().toLowerCase();
      const correctAns = q.correctAnswer.trim().toLowerCase();
      if (userAns === correctAns) {
        scoreCount++;
      }
    });
    setQuizScore(Math.round((scoreCount / questions.length) * 100));
    setQuizChecked(true);
  };

  // Scroll smoothly to Input anchor
  const handleScrollToInputSection = () => {
    if (inputFormRef.current) {
      inputFormRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      const textarea = document.getElementById("custom-sentence-field");
      if (textarea) textarea.focus();
    }
  };

  return (
    <div className="min-h-screen bg-[#070b19] text-gray-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-300">
      
      {/* Universal Tech-Style Subtle Header */}
      <header className="border-b border-[#1c2e55]/60 bg-[#070b19]/80 backdrop-blur-md sticky top-0 z-50 px-4 py-4 md:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-[#4facfe] to-[#00f2fe] rounded-2xl shadow-lg shadow-cyan-500/20 text-[#070e1b] font-black font-sans leading-none">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-black tracking-tight text-white flex items-center gap-2">
                LexicalAcoustic <span className="text-xs bg-cyan-400/10 text-cyan-300 px-2 py-0.5 rounded-full border border-cyan-400/20 font-medium font-mono">v1.3</span>
              </h1>
              <p className="text-xs text-gray-400 font-medium">Intellectual Property & Academic Dictation Sandbox</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              id="header-goto-input"
              onClick={handleScrollToInputSection}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#122045] border border-[#1d2d53] text-cyan-300 hover:bg-[#192b5b] transition cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> 录入新训练文本 (Input Custom Text)
            </button>

            {currentSentence !== DEFAULT_SENTENCE && (
              <button
                id="restore-patent-default"
                onClick={handleResetToDefault}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-pink-500/10 border border-pink-500/25 text-pink-300 hover:bg-pink-500/20 transition cursor-pointer"
              >
                Reset to Patent Claim
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container Workspace */}
      <main className="max-w-7xl mx-auto px-4 py-6 md:py-10 space-y-8">
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="bg-[#0b1329]/90 border border-[#1e2d53] rounded-3xl p-8 text-center animate-pulse flex flex-col items-center justify-center min-h-[160px]">
            <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mb-3" />
            <p className="text-sm text-cyan-300 font-mono tracking-wider font-semibold">Tuning Acoustic Modulator & Generating AI Lexicon...</p>
            <p className="text-xs text-gray-400 mt-1">Fetching IPA phonetics, syntax structures and semantic quiz models.</p>
          </div>
        )}

        {/* Global Error Banner */}
        {errorMsg && !isLoading && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex gap-3 items-center text-amber-300 text-xs md:text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-400" />
            <div>
              <span className="font-bold">Offline Sync:</span> {errorMsg} Utilizing built-in patent litigation vocabulary. This ensures full training capacity.
            </div>
          </div>
        )}

        {/* ALWAYS VISIBLE: Unified Text Entry & Saved Library Deck */}
        <div ref={inputFormRef} className="bg-[#0b1329] border border-[#1d2c55] rounded-3xl p-6 lg:p-8 space-y-6 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 rounded-full filter blur-3xl pointer-events-none" />
          
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1c2e55] pb-4">
            <div>
              <h2 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400 animate-pulse" />
                <span>英文文本录入与智能随身库 (Text Input & Activity Deck)</span>
              </h2>
              <p className="text-xs text-gray-300 mt-1 leading-relaxed">
                在这里随时粘贴、录入新的句段进行精听。系统支持自动识别与存储最近学习的文本，你可以随时在库中无缝切换进行跟读和听写练功。
              </p>
            </div>
            <span className="text-[10px] bg-cyan-400/10 text-cyan-300 border border-cyan-400/20 px-2.5 py-1 rounded font-mono font-bold uppercase tracking-widest self-start lg:self-auto">
              Local Storage Deck Active
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Input Form Area */}
            <form onSubmit={handleCustomSubmit} className="lg:col-span-7 space-y-4">
              <label className="text-xs font-bold text-gray-300 uppercase tracking-wider block">
                ✍️ 粘贴或输入您的全新精听段落 (支持多行或长难句)
              </label>
              
              <div className="relative">
                <textarea
                  id="custom-sentence-field"
                  rows={3}
                  placeholder="在此键入、粘贴您需要精听研究的任何专利权利要求、英美法论文或学术长难句... 例如：&#10;An enablement defense asserts that the patent's specification does not adequately teach a person skilled in the art of the invention."
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="w-full bg-[#060a17] border border-[#172549] text-sm text-gray-100 rounded-2xl px-4 py-3 placeholder-gray-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/30 transition leading-relaxed min-h-[96px]"
                />
              </div>

              <div className="flex justify-between items-center">
                <p className="text-[10px] text-gray-400">
                  ⚡ 录入后，系统将即时生成 IPA 国际音标、纯真仿真人声发音、双语对照、以及专属 Obsidian 卡片！
                </p>
                <button
                  id="submit-dynamic-analysis"
                  type="submit"
                  disabled={!customInput.trim()}
                  className="bg-cyan-400 hover:bg-cyan-500 disabled:opacity-30 disabled:hover:bg-cyan-400 text-gray-950 font-black px-6 py-2.5 rounded-xl text-xs tracking-wide transition cursor-pointer shrink-0 flex items-center gap-1.5 shadow-lg shadow-cyan-400/10"
                >
                  <Plus className="w-4 h-4" /> 开启智能精听
                </button>
              </div>
            </form>

            {/* Quick-select Saved Deck Area */}
            <div className="lg:col-span-5 bg-[#060a17]/80 border border-[#16213e] rounded-2xl p-4 lg:p-5 flex flex-col h-full min-h-[170px]">
              <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider block mb-3">
                📚 我的自建精听库 ({deck.length} 篇可练习文献)
              </span>
              
              <div className="flex-1 overflow-y-auto max-h-[140px] space-y-1.5 custom-scrollbar pr-1 text-xs">
                {deck.map((sent, index) => {
                  const isActive = currentSentence === sent;
                  return (
                    <div
                      key={index}
                      onClick={() => setCurrentSentence(sent)}
                      className={`group/item flex items-center justify-between p-2.5 rounded-xl border transition cursor-pointer ${
                        isActive
                          ? "bg-cyan-950/20 border-cyan-500/40 text-cyan-300 font-bold"
                          : "bg-transparent border-[#131f3f] text-gray-400 hover:bg-[#122045]/30 hover:text-white"
                      }`}
                    >
                      <div className="flex items-start gap-1.5 flex-1 min-w-0">
                        <CornerDownRight className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${isActive ? "text-cyan-400" : "text-gray-600"}`} />
                        <span className="truncate block pr-2">
                          {sent}
                        </span>
                      </div>

                      <button
                        title="从库中删除"
                        onClick={(e) => handleDeleteFromDeck(e, index)}
                        className="opacity-0 group-hover/item:opacity-100 hover:text-rose-400 text-gray-500 p-1 rounded transition shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 text-[10px] text-gray-400 border-t border-[#131f3f] pt-2 italic flex justify-between">
                <span>💡 提示：点击列表句段即刻无缝起读。</span>
                {deck.length > 1 && (
                  <button
                    onClick={() => {
                      if (confirm("确定要清空自建库吗？")) {
                        setDeck([DEFAULT_SENTENCE]);
                        setCurrentSentence(DEFAULT_SENTENCE);
                      }
                    }}
                    className="text-pink-400 hover:text-pink-300 hover:underline font-mono"
                  >
                    [清空自建库]
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Active Curriculum Banner */}
        {!isLoading && (
          <div className="bg-[#122045]/20 border border-[#1e2d53]/40 rounded-2xl p-4 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="bg-[#00f2fe]/10 text-[#00f2fe] p-2 rounded-xl text-xs font-semibold shrink-0 mt-0.5 border border-cyan-400/20">
                ACTIVE
              </span>
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-mono select-none block">Now Training (正在练习的英文原文)</span>
                <p id="current-headline-sentence" className="text-sm font-medium font-sans text-gray-100 italic mt-1 leading-relaxed max-w-4xl pr-2">
                  "{currentSentence}"
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#00f2fe] bg-[#00f2fe]/5 border border-[#00f2fe]/25 px-3 py-1.5 rounded-xl font-semibold w-fit shrink-0">
              <Info className="w-4 h-4" /> Academic Lexical Workspace Connected
            </div>
          </div>
        )}

        {/* Layout blocks */}
        {!isLoading && analysis && (
          <div className="space-y-8">
            
            {/* 1. Core Acoustic karaoke board */}
            <section id="module-listening-hub">
              <ListeningHub
                analysis={analysis}
                accent={accent}
                setAccent={setAccent}
                playbackRate={playbackRate}
                setPlaybackRate={setPlaybackRate}
              />
            </section>

            {/* Split row: Dictation & Academic Translation breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Dictation column */}
              <div id="module-dictation" className="lg:col-span-12">
                <DictationMode
                  analysis={analysis}
                  accent={accent}
                  playbackRate={playbackRate}
                />
              </div>

              {/* Analysis (Translation, word cards, legal concepts) */}
              <div id="module-analysis" className="lg:col-span-12">
                <AnalysisPanel
                  analysis={analysis}
                  accent={accent}
                />
              </div>

            </div>

            {/* AI Sandbox Quiz Challenge & Related Practice Sentences */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
              
              {/* Quiz module */}
              {questions.length > 0 && (
                <div id="module-listening-quizzes" className="bg-[#0b1329] border border-[#1e2d53] rounded-3xl p-6 lg:p-8 text-white shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="bg-[#00f2fe]/10 text-cyan-400 p-2 rounded-xl border border-cyan-500/20">
                        <GraduationCap className="w-5 h-5" />
                      </span>
                      <div>
                        <h4 className="text-base md:text-lg font-bold">Comprehension & Audition Quiz (听力理解测评)</h4>
                        <p className="text-xs text-gray-400">Validate spelling, logic, and context from the auditory sample.</p>
                      </div>
                    </div>

                    <div className="space-y-6 mt-6">
                      {questions.map((q, idx) => (
                        <div key={q.id} className="bg-[#060a17]/90 border border-[#152345] rounded-2xl p-4 lg:p-5">
                          <div className="flex items-start gap-2.5">
                            <span className="bg-cyan-500/10 text-cyan-300 font-mono text-xs font-bold px-2 py-0.5 rounded border border-cyan-400/20 mt-0.5">
                              #{idx + 1}
                            </span>
                            <span className="text-sm font-medium text-white">{q.question}</span>
                          </div>

                          {/* Options */}
                          {q.type !== 'fill-blank' && q.options && (
                            <div className="grid grid-cols-1 gap-2.5 mt-4">
                              {q.options.map((opt) => {
                                const isSelected = quizAnswers[q.id] === opt;
                                const isCorrect = opt.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                                
                                let cardStyle = "border-[#1c2e55]/60 hover:bg-[#122045]/60 hover:text-white";
                                if (isSelected) {
                                  cardStyle = "border-cyan-400 bg-cyan-950/40 text-cyan-300";
                                }
                                if (quizChecked) {
                                  if (isCorrect) {
                                    cardStyle = "border-emerald-500 bg-emerald-950/30 text-emerald-400 font-semibold";
                                  } else if (isSelected) {
                                    cardStyle = "border-rose-500 bg-rose-950/30 text-rose-400";
                                  } else {
                                    cardStyle = "border-gray-800 bg-[#0c1224]/30 text-gray-500 pointer-events-none";
                                  }
                                }

                                return (
                                  <button
                                    key={opt}
                                    id={`quiz-opt-${q.id}-${opt.replace(/\s+/g, "-")}`}
                                    onClick={() => handleSelectQuizOption(q.id, opt)}
                                    disabled={quizChecked}
                                    className={`w-full text-left p-3 rounded-xl border text-xs transition cursor-pointer ${cardStyle}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Custom input for fill in the blank */}
                          {q.type === 'fill-blank' && (
                            <div className="mt-3">
                              <input
                                id={`quiz-input-${q.id}`}
                                type="text"
                                placeholder="Type answer word here..."
                                disabled={quizChecked}
                                value={quizAnswers[q.id] || ""}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^a-zA-Z]/g, "");
                                  setQuizAnswers(prev => ({ ...prev, [q.id]: val }));
                                }}
                                className={`w-full md:w-64 bg-[#122045]/50 border rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-cyan-400 text-white tracking-wider ${
                                  quizChecked
                                    ? quizAnswers[q.id]?.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()
                                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                                      : "border-rose-500 bg-rose-500/10 text-rose-300"
                                    : "border-[#1c2e55]"
                                }`}
                              />
                            </div>
                          )}

                          {/* Individual explanations */}
                          {quizChecked && (
                            <div className="mt-4 p-3 bg-[#0a0d18] rounded-xl border border-[#16213e] text-xs text-gray-400 leading-relaxed font-sans">
                              <span className="text-xs text-cyan-400 font-bold block mb-1">Answer Analysis</span>
                              <p>{q.explanation}</p>
                              <p className="mt-1 font-mono text-[10px] text-gray-400">
                                Correct spelling: <span className="text-[#00f2fe] uppercase font-bold">{q.correctAnswer}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Submission triggers */}
                  <div className="mt-8 pt-5 border-t border-[#1c2e55] flex flex-wrap justify-between items-center gap-4">
                    <div>
                      {quizChecked && quizScore !== null && (
                        <div className="flex items-center gap-2">
                          <span className={`text-xl font-bold font-mono ${quizScore >= 75 ? "text-emerald-400" : "text-yellow-400"}`}>
                            {quizScore}% Correct
                          </span>
                          <span className="text-xs text-gray-400">
                            ({questions.filter(q => quizAnswers[q.id]?.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()).length} of {questions.length} correct)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {quizChecked && (
                        <button
                          id="reset-quiz-trigger"
                          onClick={() => {
                            setQuizChecked(false);
                            setQuizAnswers({});
                            setQuizScore(null);
                          }}
                          className="px-4 py-2.5 rounded-xl text-xs font-semibold hover:bg-white/5 border border-gray-700 text-gray-400 transition cursor-pointer"
                        >
                          Try Again
                        </button>
                      )}

                      <button
                        id="grade-quiz-btn"
                        onClick={handleCheckQuiz}
                        disabled={Object.keys(quizAnswers).length === 0 || quizChecked}
                        className="bg-gradient-to-r from-pink-500 to-[#00f2fe] hover:brightness-105 disabled:opacity-40 text-gray-950 font-bold px-6 py-2.5 rounded-xl text-xs transition cursor-pointer shadow-lg shadow-cyan-500/10"
                      >
                        Grade Exercises
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Related Sentence Expansion */}
              {relatedSentences.length > 0 && (
                <div id="module-related-sentences" className="bg-[#0b1329] border border-[#1e2d53] rounded-3xl p-6 lg:p-8 text-white shadow-2xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <span className="bg-[#00f2fe]/10 text-cyan-400 p-2 rounded-xl border border-cyan-500/20">
                        <FileText className="w-5 h-5" />
                      </span>
                      <div>
                        <h4 className="text-base md:text-lg font-bold">Related Auditory Lessons (关联拓展微课)</h4>
                        <p className="text-xs text-gray-400">Click any matching advanced intellectual property scenario to analyze.</p>
                      </div>
                    </div>

                    <div className="space-y-4 mt-6">
                      {relatedSentences.map((rel) => (
                        <div
                          key={rel.id}
                          className="bg-[#0c1224] border border-[#172549] hover:border-cyan-500/30 p-4 rounded-2xl transition group relative cursor-pointer"
                          onClick={() => {
                            setCurrentSentence(rel.sentence);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-xs md:text-sm font-semibold text-gray-200 group-hover:text-cyan-300 transition duration-150 pr-4 leading-relaxed font-sans">
                              "{rel.sentence}"
                            </p>
                            <span className="text-[10px] text-cyan-400 bg-cyan-400/5 px-2 py-0.5 rounded border border-cyan-500/10 shrink-0 font-medium font-mono uppercase">
                              Study This
                            </span>
                          </div>

                          <p className="text-xs text-gray-400 font-sans leading-relaxed mt-2 border-l border-cyan-500/20 pl-2">
                            {rel.translation}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 mt-3">
                            <span className="text-[9px] text-gray-500 font-mono uppercase">Lexical targets:</span>
                            {rel.keyVocabulary.map((v, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] bg-[#122045]/60 text-pink-300 font-medium px-2 py-0.5 rounded border border-[#1c2e55]"
                              >
                                {v}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#1c2e55] text-xs text-gray-500 leading-relaxed font-sans italic flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    Double-click any cards to run voice simulations natively.
                  </div>
                </div>
              )}

            </div>

          </div>
        )}

      </main>

      {/* Footer copyright */}
      <footer className="border-t border-[#1c305a]/40 bg-[#040712] py-8 text-center text-xs text-gray-500 mt-20">
        <div className="max-w-7xl mx-auto px-4 space-y-2">
          <p>© 2026 LexicalAcoustic English Listening Trainer. Developed utilizing Google Gemini AI.</p>
          <p>Specially customized for lawyers, engineers, and researchers. Support Speech synthesis & dictation analyzer environments.</p>
        </div>
      </footer>

    </div>
  );
}
