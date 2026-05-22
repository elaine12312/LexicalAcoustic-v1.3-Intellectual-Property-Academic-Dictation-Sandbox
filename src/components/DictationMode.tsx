import React, { useState, useEffect } from "react";
import { Play, Check, HelpCircle, RotateCcw, AlertCircle, Sparkles, BookOpen, Volume2 } from "lucide-react";
import { SentenceAnalysis } from "../types";

interface DictationModeProps {
  analysis: SentenceAnalysis;
  accent: string;
  playbackRate: number;
}

interface DictationGap {
  wordIndex: number; // Index in original split
  cleanWord: string; // Correct answer
  hintWord: string;  // Word with blanks e.g. "p_ _ _ _ _ _s"
  inputType: string;
  userValue: string;
  status: 'empty' | 'correct' | 'incorrect';
}

export default function DictationMode({ analysis, accent, playbackRate }: DictationModeProps) {
  const [gaps, setGaps] = useState<DictationGap[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [dictationChecked, setDictationChecked] = useState(false);
  const [overallScore, setOverallScore] = useState<number | null>(null);

  // Local speed control state inside Dictation Mode to prevent browser/driver sluggishness
  const [localRate, setLocalRate] = useState<number>(playbackRate || 1.0);

  // Sync with parent volume/speed unless modified locally
  useEffect(() => {
    if (playbackRate) {
      setLocalRate(playbackRate);
    }
  }, [playbackRate]);

  const sentenceWords = analysis.sentence.split(/\s+/);

  // Initialize gaps for the sentence
  useEffect(() => {
    // Determine which words to place inside dictation gaps
    // For default sentence: "patentees", "species", "patent", "broader", "genus" should strictly be the core practice words.
    // For custom sentences: choose important words (length > 4 or containing key technical elements) dynamically
    const wordsToGap = ["patentees", "species", "patent", "broader", "genus", "invention", "particular"];
    
    const newGaps: DictationGap[] = [];
    
    sentenceWords.forEach((word, idx) => {
      // Keep original capitalisation intact for cleanWord, but clean punctuations
      const cleanWord = word.replace(/[—\-,.!?()“”]/g, "");
      const lowerClean = cleanWord.toLowerCase();
      
      // Select words dynamically or specifically
      const isSpeciaList = wordsToGap.includes(lowerClean) || (cleanWord.length > 5 && Math.random() > 0.4);
      
      if (isSpeciaList && cleanWord.length > 2 && newGaps.length < 5) {
        // Generate pre-masked hint like "p_ _ _ _ _ _s" or "g_ _ _ _"
        let hinted = cleanWord[0] + "_ ".repeat(cleanWord.length - 2) + cleanWord[cleanWord.length - 1];
        if (cleanWord.length <= 4) {
          hinted = cleanWord[0] + "_ ".repeat(cleanWord.length - 1);
        }

        newGaps.push({
          wordIndex: idx,
          cleanWord: cleanWord, // Store original capitalization
          hintWord: hinted,
          inputType: "text",
          userValue: "",
          status: 'empty'
        });
      }
    });

    // Sort by wordIndex
    newGaps.sort((a, b) => a.wordIndex - b.wordIndex);
    setGaps(newGaps);
    setDictationChecked(false);
    setOverallScore(null);
  }, [analysis]);

  // Handle specific speech synthesis playback
  const playTargetWord = (word: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(word);
    utterance.rate = localRate; // Play vocabulary precisely at selected speed!
    
    if (accent === "US") {
      utterance.lang = "en-US";
    } else if (accent === "UK") {
      utterance.lang = "en-GB";
    } else {
      utterance.lang = "en-AU";
    }

    setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    window.speechSynthesis.speak(utterance);
  };

  const playEntireSentence = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(analysis.sentence);
    utterance.rate = localRate; // Play the whole sentence at selected local state speed
    
    if (accent === "US") {
      utterance.lang = "en-US";
    } else if (accent === "UK") {
      utterance.lang = "en-GB";
    } else {
      utterance.lang = "en-AU";
    }

    setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    window.speechSynthesis.speak(utterance);
  };

  // Check user values
  const handleCheckAnswers = () => {
    let correctCount = 0;
    const updatedGaps = gaps.map((gap) => {
      // Robust case-insensitive equal comparison
      const isCorrect = gap.userValue.trim().toLowerCase() === gap.cleanWord.toLowerCase();
      if (isCorrect) correctCount++;
      return {
        ...gap,
        status: isCorrect ? 'correct' as const : 'incorrect' as const
      };
    });

    setGaps(updatedGaps);
    setDictationChecked(true);
    setOverallScore(Math.round((correctCount / gaps.length) * 100));
  };

  const resetDictation = () => {
    const reseted = gaps.map(gap => ({ ...gap, userValue: "", status: 'empty' as const }));
    setGaps(reseted);
    setDictationChecked(false);
    setOverallScore(null);
    setShowHints(false);
  };

  return (
    <div id="dictation-mode" className="bg-[#0b1329]/95 border border-[#1e2d53] rounded-3xl p-6 lg:p-8 text-white shadow-2xl relative">
      <div className="absolute top-4 right-4 text-xs font-mono text-[#00f2fe]/40 uppercase select-none">
        Dictation Sandbox
      </div>

      <div className="flex items-center gap-3 mb-4">
        <span className="bg-[#00f2fe]/10 text-cyan-400 p-2 rounded-xl border border-cyan-500/20">
          <BookOpen className="w-5 h-5" />
        </span>
        <div>
          <h3 className="text-lg font-bold font-sans">Active Listening Dictation (单句精听与听写)</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Play the audio source, identify the missing technical keywords, and type your inputs.
          </p>
        </div>
      </div>

      {/* Controller Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 bg-[#122045]/40 p-4 rounded-2xl border border-[#1d2d55]">
        
        <div className="flex flex-wrap items-center gap-3">
          <button
            id="dictation-play-sentence"
            onClick={playEntireSentence}
            className="flex items-center gap-2 bg-[#122045] hover:bg-[#1b2b5a] text-cyan-300 font-medium text-xs px-4 py-2.5 rounded-xl border border-cyan-500/10 cursor-pointer transition"
          >
            <Play className="w-4 h-4 text-cyan-400" /> Play Sentence Audio
          </button>

          <button
            id="toggle-dictation-hints"
            onClick={() => setShowHints(!showHints)}
            className={`flex items-center gap-2 text-xs px-4 py-2.5 rounded-xl border cursor-pointer transition ${
              showHints
                ? "bg-pink-500/10 text-pink-400 border-pink-500/30"
                : "bg-[#122045] text-gray-400 border-[#1f3260] hover:bg-[#1b2b5a]"
            }`}
          >
            <HelpCircle className="w-4 h-4" /> {showHints ? "Hide Hints" : "Show Letter Hints"}
          </button>

          <button
            id="reset-dictation-board"
            onClick={resetDictation}
            className="flex items-center gap-2 bg-[#122045] hover:bg-[#1b2b5a] text-gray-400 text-xs px-4 py-2.5 rounded-xl border border-[#1f3260] cursor-pointer transition"
          >
            <RotateCcw className="w-4 h-4" /> Clear Board
          </button>
        </div>

        {/* Dictation Mode Rate Selector (听写专属速度调节) */}
        <div className="flex items-center gap-2 bg-[#060a17] hover:bg-[#101932] px-3.5 py-1.5 rounded-xl border border-[#1f3260] transition-colors">
          <Volume2 className="w-4 h-4 text-pink-400" />
          <span className="text-xs text-gray-400 font-semibold whitespace-nowrap">听写发音速率 (Dictation Speed):</span>
          <select
            value={localRate}
            onChange={(e) => {
              setLocalRate(parseFloat(e.target.value));
              if (typeof window !== "undefined" && window.speechSynthesis) {
                window.speechSynthesis.cancel();
              }
              setIsPlaying(false);
            }}
            className="bg-transparent text-xs font-bold text-[#00f2fe] focus:outline-none cursor-pointer pr-1"
          >
            <option value="0.5" className="bg-[#0b1329] text-white">0.50x Ultra Slow (极慢听音)</option>
            <option value="0.75" className="bg-[#0b1329] text-white">0.75x Slow (慢语速)</option>
            <option value="0.9" className="bg-[#0b1329] text-white">0.90x Slightly Slow (稍慢磨耳)</option>
            <option value="1.0" className="bg-[#0b1329] text-white">1.00x Normal (标准常速)</option>
            <option value="1.15" className="bg-[#0b1329] text-white">1.15x Slightly Fast (稍快练习)</option>
            <option value="1.25" className="bg-[#0b1329] text-white">1.25x Swift (快速磨耳)</option>
            <option value="1.5" className="bg-[#0b1329] text-white">1.50x Fast (极速冲击)</option>
          </select>
        </div>

      </div>

      {/* Gapped Sentence Layout */}
      <div className="bg-[#060a17] border border-[#152345] rounded-2xl p-6 mb-6">
        <div className="text-gray-300 text-base md:text-lg leading-loose font-sans tracking-wide">
          {sentenceWords.map((word, idx) => {
            const gap = gaps.find(g => g.wordIndex === idx);
            if (gap) {
              const endsWithPunctuation = word.match(/[—\-,.!?()“”]/g);
              const punctuationStr = endsWithPunctuation ? endsWithPunctuation.join("") : "";
              
              return (
                <span key={idx} className="inline-block mx-1.5 my-1.5 align-baseline">
                  <div className="relative inline-block">
                    <input
                      id={`dictation-gap-${gap.wordIndex}`}
                      type="text"
                      placeholder={showHints ? gap.hintWord : "???"}
                      value={gap.userValue}
                      disabled={dictationChecked && gap.status === 'correct'}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^a-zA-Z]/g, "");
                        const updated = gaps.map(g => g.wordIndex === idx ? { ...g, userValue: val } : g);
                        setGaps(updated);
                      }}
                      className={`w-36 px-2.5 py-1.5 text-sm rounded-xl font-semibold bg-[#122045]/60 text-center tracking-wider focus:outline-none border transition-all ${
                        gap.status === 'correct'
                          ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                          : gap.status === 'incorrect'
                          ? "border-rose-500 bg-rose-500/10 text-rose-300 placeholder-rose-300/40"
                          : "border-[#1c2e55] focus:border-cyan-400 text-cyan-300 focus:bg-[#122045]"
                      }`}
                    />
                    
                    {/* Floating mini audio helper for specific blank */}
                    <button
                      id={`play-target-word-${gap.wordIndex}`}
                      onClick={() => playTargetWord(gap.cleanWord)}
                      title="Speak this specific word"
                      className="absolute -top-3.5 -right-2 bg-cyan-500 hover:bg-cyan-400 text-gray-950 p-1.5 rounded-full shadow-lg border border-cyan-300/30 scale-75 cursor-pointer leading-none"
                    >
                      <Play className="w-2.5 h-2.5" fill="currentColor" />
                    </button>
                  </div>
                  <span className="text-gray-400 font-sans">{punctuationStr} </span>
                </span>
              );
            }
            return <span key={idx} className="mr-1">{word} </span>;
          })}
        </div>
      </div>

      {/* Evaluate & Validate triggers */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
        <div>
          {dictationChecked && overallScore !== null && (
            <div className="flex items-center gap-3 bg-[#060a17] border border-[#152345] px-4 py-3 rounded-2xl">
              <span className="text-xs text-gray-500 block">Dictation Score</span>
              <span className={`text-xl font-mono font-bold ${overallScore >= 80 ? "text-emerald-400" : "text-yellow-400"}`}>
                {overallScore}% Accurate
              </span>
              <span className="text-xs text-gray-400">
                ({gaps.filter(g => g.status === 'correct').length}/{gaps.length} words correctly typed)
              </span>
            </div>
          )}
        </div>

        <button
          id="check-dictation-btn"
          onClick={handleCheckAnswers}
          className="bg-gradient-to-r from-cyan-500 to-[#00f2fe] text-[#070e1b] font-bold px-6 py-3 rounded-xl hover:brightness-105 transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          <Check className="w-4 h-4" /> Check Spelling
        </button>
      </div>

      {/* Answer Key Reveals */}
      {dictationChecked && gaps.some(g => g.status === 'incorrect') && (
        <div className="mt-6 bg-[#0c0f1d] border border-rose-500/20 p-4 rounded-2xl animate-fadeIn">
          <div className="flex items-center gap-2 text-rose-300 text-xs font-semibold mb-2">
            <AlertCircle className="w-4 h-4" /> Corrections Breakdown (听写解析修正)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gaps.map((gap) => (
              <div
                key={gap.wordIndex}
                className={`p-3 rounded-xl border text-xs flex flex-col ${
                  gap.status === 'correct'
                    ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-400"
                    : "border-rose-500/30 bg-rose-500/5 text-rose-300"
                }`}
              >
                <div className="flex justify-between font-medium">
                  <span className="text-gray-400">Position #{gap.wordIndex + 1}</span>
                  <span>{gap.status === 'correct' ? "✓ Correct" : "✗ Typo"}</span>
                </div>
                <div className="mt-1 font-mono">
                  You entered: <span className="text-white italic font-semibold">{gap.userValue || "None"}</span>
                </div>
                {gap.status !== 'correct' && (
                  <div className="mt-1 text-[#00f2fe] font-mono">
                    Correct word: <span className="font-bold underline">{gap.cleanWord}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
