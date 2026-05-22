import React, { useState, useEffect, useRef } from "react";
import { Play, Pause, RotateCcw, Volume2, Globe, Sparkles, Check, HelpCircle, ArrowRight, Download } from "lucide-react";
import { SentenceAnalysis } from "../types";

interface ListeningHubProps {
  analysis: SentenceAnalysis;
  onActiveWordChange?: (wordIndex: number) => void;
  accent: string;
  setAccent: (accent: string) => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
}

export default function ListeningHub({
  analysis,
  accent,
  setAccent,
  playbackRate,
  setPlaybackRate
}: ListeningHubProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentWordIndex, setCurrentWordIndex] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [repeatMode, setRepeatMode] = useState<boolean>(false);
  const [shadowText, setShadowText] = useState("");
  const [shadowResult, setShadowResult] = useState<{ similarity: number; matches: string[] } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [micFeedback, setMicFeedback] = useState<string>("");
  const [isDownloading, setIsDownloading] = useState(false);
  const [showDownloadHelper, setShowDownloadHelper] = useState(false);
  const [downloadFallbackUrl, setDownloadFallbackUrl] = useState<string | null>(null);

  const handleDownloadAudio = async () => {
    setIsDownloading(true);
    setShowDownloadHelper(false);
    setDownloadFallbackUrl(null);
    
    const q = analysis.sentence;
    // Map accent to correct TTS lang parameter
    const lang = accent === "US" ? "en" : accent === "UK" ? "en-gb" : "en-au";
    const directUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${lang}&client=tw-ob&q=${encodeURIComponent(q)}`;

    try {
      const downloadParam = encodeURIComponent(q);
      const res = await fetch(`/api/download-audio?q=${downloadParam}&lang=${lang}`);
      
      if (!res.ok) {
        throw new Error("Failed to download pure synthesized audio from server proxy.");
      }
      
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");
      downloadLink.href = blobUrl;
      downloadLink.download = `LexicalAcoustic-${accent}-${Date.now()}.mp3`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      console.warn("Proxy download failed, launching client-side fallback:", err);
      // Gracefully switch to client fallback URL & open in a new tab bypassing server limits
      setDownloadFallbackUrl(directUrl);
      setShowDownloadHelper(true);
      window.open(directUrl, "_blank");
    } finally {
      setIsDownloading(false);
    }
  };

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const sentenceWords = analysis.sentence.split(/\s+/);

  // Load physical browser voices
  useEffect(() => {
    const loadVoices = () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        const availableVoices = window.speechSynthesis.getVoices();
        setVoices(availableVoices);
        
        // Pick default English voice (preferably UK or US)
        const defaultVoice = availableVoices.find(
          (v) => (v.lang.startsWith("en-") && v.name.includes("Natural")) ||
                 (v.lang.startsWith("en-US") && v.name.includes("Google")) ||
                 (v.lang.startsWith("en-US")) ||
                 v.lang.startsWith("en")
        );
        if (defaultVoice) {
          setSelectedVoice(defaultVoice);
        }
      }
    };

    loadVoices();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Sync voices with accent select
  useEffect(() => {
    if (voices.length > 0) {
      const match = voices.find((v) => {
        if (accent === "US") return v.lang === "en-US";
        if (accent === "UK") return v.lang === "en-GB";
        if (accent === "AU") return v.lang === "en-AU";
        return v.lang.startsWith("en");
      });
      if (match) setSelectedVoice(match);
    }
  }, [accent, voices]);

  // Handle Playback & Stop
  const handlePlayPause = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      setCurrentWordIndex(null);
    } else {
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(analysis.sentence);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      utterance.rate = playbackRate;
      
      // Tracking spoken words in real time
      utterance.onboundary = (event) => {
        if (event.name === "word") {
          const charIndex = event.charIndex;
          // Calculate which word contains this character index
          let accumulatedCharCount = 0;
          for (let i = 0; i < sentenceWords.length; i++) {
            const word = sentenceWords[i];
            const cleanWord = word.replace(/[—\-,.!?]/g, "");
            accumulatedCharCount = analysis.sentence.indexOf(cleanWord, accumulatedCharCount);
            if (accumulatedCharCount >= charIndex) {
              setCurrentWordIndex(i);
              break;
            }
            accumulatedCharCount += cleanWord.length;
          }
        }
      };

      utterance.onend = () => {
        setIsPlaying(false);
        setCurrentWordIndex(null);
        if (repeatMode) {
          // Micro-timeout to trigger repeat
          setTimeout(() => {
            handlePlayPause();
          }, 600);
        }
      };

      utterance.onerror = () => {
        setIsPlaying(false);
        setCurrentWordIndex(null);
      };

      utteranceRef.current = utterance;
      setIsPlaying(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopAudio = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setCurrentWordIndex(null);
  };

  // Shadowing recognition using standard SpeechRecognition API
  const startRecording = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicFeedback("Your browser does not support Speech Recognition. Try manual practice!");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = selectedVoice?.lang || "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsRecording(true);
      setShadowText("");
      setShadowResult(null);
      setMicFeedback("Listening... Speak the sentence now!");
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setShadowText(transcript);
      evaluateShadowing(transcript);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setMicFeedback(`Speech error: ${event.error}. Please try again.`);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
  };

  // Evaluate accuracy score
  const evaluateShadowing = (text: string) => {
    const cleanOrig = analysis.sentence.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()—]/g, "");
    const cleanInput = text.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()—]/g, "");

    const origWords = cleanOrig.split(/\s+/);
    const inputWords = cleanInput.split(/\s+/);

    const matches = inputWords.filter(word => origWords.includes(word));
    const rawScore = matches.length / Math.max(origWords.length, 1);
    const similarity = Math.round(rawScore * 100);

    setShadowResult({
      similarity,
      matches
    });
    setMicFeedback(`Evaluation Complete: ${similarity}% Match!`);
  };

  return (
    <div id="listening-hub" className="bg-[#0b1329] border border-[#1e2d53] rounded-3xl p-6 lg:p-8 text-white shadow-2xl relative overflow-hidden">
      {/* Decorative backdrop glow */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#00f2fe] rounded-full filter blur-[100px] opacity-15 pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-[#4facfe] rounded-full filter blur-[100px] opacity-15 pointer-events-none" />

      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-[#1c2e55]">
        <div>
          <span className="bg-[#00f2fe]/10 text-[#00f2fe] px-3.5 py-1 text-xs rounded-full font-semibold border border-[#00f2fe]/20 tracking-wide uppercase inline-flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" /> Listening Space
          </span>
          <h2 className="text-xl md:text-2xl font-bold font-sans tracking-tight">
            English Auditory Trainer
          </h2>
          <p className="text-gray-400 text-sm mt-0.5">
            Train your auditory memory with specialized legal and technology concepts.
          </p>
        </div>

        {/* Accent / Control settings bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Accent Select */}
          <div className="flex items-center gap-2 bg-[#122045] px-3 py-1.5 rounded-xl border border-[#1c2e55]">
            <Globe className="w-4 h-4 text-cyan-400" />
            <select
              id="accent-select"
              value={accent}
              onChange={(e) => {
                setAccent(e.target.value);
                stopAudio();
              }}
              className="bg-transparent text-sm font-medium focus:outline-none text-white cursor-pointer pr-1"
            >
              <option value="US" className="bg-[#0b1329] text-white">English (US)</option>
              <option value="UK" className="bg-[#0b1329] text-white">English (UK)</option>
              <option value="AU" className="bg-[#0b1329] text-white">English (AU)</option>
            </select>
          </div>

          {/* Rate Select */}
          <div className="flex items-center gap-2 bg-[#122045] px-3 py-1.5 rounded-xl border border-[#1c2e55]">
            <Volume2 className="w-4 h-4 text-pink-400" />
            <select
              id="rate-select"
              value={playbackRate}
              onChange={(e) => {
                setPlaybackRate(parseFloat(e.target.value));
                stopAudio();
              }}
              className="bg-transparent text-sm font-medium focus:outline-none text-white cursor-pointer pr-1"
            >
              <option value="0.5" className="bg-[#0b1329] text-white">0.50x Slow</option>
              <option value="0.75" className="bg-[#0b1329] text-white">0.75x Medium</option>
              <option value="1.0" className="bg-[#0b1329] text-white">1.00x Normal</option>
              <option value="1.25" className="bg-[#0b1329] text-white">1.25x Swift</option>
              <option value="1.5" className="bg-[#0b1329] text-white">1.50x High</option>
            </select>
          </div>
        </div>
      </div>

      {/* Word Wave Board */}
      <div className="bg-[#060a17] border border-[#152345] rounded-2xl p-6 md:p-8 min-h-[140px] flex items-center justify-center mb-6 relative">
        <p className="text-lg md:text-2xl font-sans tracking-wide leading-relaxed text-center font-medium max-w-4xl text-gray-200">
          {sentenceWords.map((word, i) => {
            const isHighlighted = currentWordIndex === i;
            return (
              <span
                key={i}
                className={`inline-block mr-2 px-1 rounded transition-all duration-150 ${
                  isHighlighted
                    ? "bg-[#00f2fe]/20 text-[#00f2fe] border-b-2 border-[#00f2fe] pointer-events-none scale-105 font-semibold"
                    : "hover:text-cyan-300 transition-colors"
                }`}
              >
                {word}
              </span>
            );
          })}
        </p>
      </div>

      {/* Audition Player Panels */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Play controls */}
        <div className="md:col-span-6 flex items-center gap-4">
          <button
            id="play-main-audio"
            onClick={handlePlayPause}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${
              isPlaying
                ? "bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30"
                : "bg-gradient-to-r from-[#4facfe] to-[#00f2fe] hover:brightness-105 text-[#070e1b] font-bold shadow-lg shadow-cyan-500/30"
            }`}
            title={isPlaying ? "Pause Listening" : "Start Audition Playback"}
          >
            {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
          </button>

          <button
            id="stop-audio"
            onClick={stopAudio}
            className="w-11 h-11 bg-[#122045] hover:bg-[#1a2e5f] border border-[#1f3260] text-gray-300 flex items-center justify-center rounded-xl transition"
            title="Reset Audio Playback pointer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            id="repeat-toggle"
            onClick={() => setRepeatMode(!repeatMode)}
            className={`px-4 py-2.5 rounded-xl border text-sm font-medium transition cursor-pointer ${
              repeatMode
                ? "bg-pink-500/10 text-pink-400 border-pink-500/30"
                : "bg-[#122045] text-gray-400 border-[#1f3260] hover:bg-[#1a2e5f]"
            }`}
          >
            {repeatMode ? "Repeat: Active" : "No Repeat"}
          </button>

          <button
            id="download-mp3-btn"
            onClick={handleDownloadAudio}
            disabled={isDownloading}
            className={`px-4 py-2.5 rounded-xl border text-sm font-medium transition cursor-pointer flex items-center gap-1.5 ${
              isDownloading
                ? "bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed"
                : "bg-gradient-to-r from-pink-500/20 to-purple-500/20 hover:from-pink-500/30 hover:to-purple-500/30 text-pink-300 border-pink-500/30 shadow-md shadow-pink-500/5 hover:scale-102"
            }`}
            title="Download this sentence as high fidelity offline MP3"
          >
            <Download className={`w-4 h-4 ${isDownloading ? "animate-bounce" : ""}`} />
            {isDownloading ? "Downloading..." : "Download MP3"}
          </button>
        </div>

        {/* Info label */}
        <div id="ipa-transcription" className="md:col-span-6 flex flex-col md:text-right">
          <span className="text-xs text-gray-500 uppercase tracking-widest font-mono select-none">IPA Acoustic Transcription (参考国际音标)</span>
          <span className="text-[#00f2fe]/80 font-mono text-xs md:text-sm tracking-wide bg-[#122045]/30 md:bg-transparent p-2.5 rounded-xl md:p-0 border border-[#1c2e55]/30 md:border-transparent mt-1 inline-block">
            {analysis.ipa}
          </span>
        </div>
      </div>

      {/* Dynamic Download Helper Box if proxy fails */}
      {showDownloadHelper && downloadFallbackUrl && (
        <div className="mt-5 p-4 rounded-2xl bg-pink-500/10 border border-pink-500/20 text-xs text-gray-200 animate-fadeIn space-y-2">
          <div className="flex items-center gap-2 font-bold text-pink-300">
            <span className="w-2 h-2 rounded-full bg-pink-400 animate-pulse shrink-0" />
            <span>已启用浏览器直连下载 (Direct Browser Audio Channel Active)</span>
          </div>
          <p className="text-gray-400 leading-relaxed font-sans pr-4">
            云端部署服务器的公网 IP 容易受到 Google 防爬虫安全策略的干预阻拦。为确保练功不受影响，系统已为您自动在<b>新标签页</b>中打开直连生成卡。您也可点击下方直连按钮立即试听、右键另存为下载，或将其一键复制：
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={downloadFallbackUrl}
              target="_blank"
              rel="noreferrer"
              className="bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold px-4 py-2 rounded-xl hover:brightness-110 active:scale-95 transition inline-flex items-center gap-1.5 shadow-md shadow-pink-500/20 text-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> 立即下载/播放纯净 MP3 音频 (100% 成功率)
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(downloadFallbackUrl);
                alert("直连音频 URL 已成功复制到剪粘板！可在 Obsidian 或各类音频插件中直接引用。");
              }}
              className="border border-[#1f3260] hover:bg-[#122045]/60 text-slate-300 hover:text-white px-3 py-2 rounded-xl transition text-xs font-semibold cursor-pointer"
            >
              复制音频 URL (Obsidian 专属直连)
            </button>
            <button
              onClick={() => setShowDownloadHelper(false)}
              className="text-slate-500 hover:text-slate-400 text-xs ml-auto transition cursor-pointer"
            >
              [关闭提示]
            </button>
          </div>
        </div>
      )}

      {/* Shadowing Practice Wing */}
      <div className="mt-8 pt-6 border-t border-[#1c2e55] bg-[#122045]/20 rounded-2xl p-4 lg:p-6 border border-[#203460] relative">
        <h3 className="text-base font-semibold flex items-center gap-2 mb-2">
          <HelpCircle className="w-5 h-5 text-cyan-400" /> Shadowing Auditory Feedback & Speak (跟读模范)
        </h3>
        <p className="text-xs text-gray-400 mb-4 max-w-3xl leading-relaxed">
          Listen carefully to the native accent, then practice speaking the exact sentence. Press "Record Follow-up" to evaluate your vocal match.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
          <button
            id="shadowing-mic-btn"
            onClick={startRecording}
            className={`px-5 py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
              isRecording
                ? "bg-red-500 text-white animate-pulse"
                : "bg-cyan-500 hover:bg-cyan-600 text-gray-950 font-semibold"
            }`}
          >
            {isRecording ? "Recording... (Speak Now)" : "Record Follow-up"}
          </button>

          {micFeedback && (
            <div className="flex-1 bg-[#060a17]/80 rounded-xl px-4 py-3 border border-[#152345] text-xs font-mono flex items-center gap-2 text-gray-300">
              <span className={`w-2.5 h-2.5 rounded-full ${isRecording ? "bg-red-500 animate-ping" : "bg-cyan-400"}`} />
              {micFeedback}
            </div>
          )}
        </div>

        {/* Dictation Score Results */}
        {shadowResult && (
          <div className="mt-4 bg-[#060a17] border border-cyan-500/20 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 animate-fadeIn">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#00f2fe]">
                <Check className="w-4 h-4 bg-cyan-400/20 rounded-full p-0.5" /> Checked Transcription
              </div>
              <p className="text-xs text-gray-400 mt-1 max-w-lg">
                Your Spoken Output: <span className="text-white italic">"{shadowText}"</span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-xs text-gray-500 block">Acoustic Score</span>
                <span className="text-lg md:text-xl font-bold text-cyan-400 font-mono">
                  {shadowResult.similarity}% Match
                </span>
              </div>
              <div className="h-10 w-1 bg-cyan-500/20 rounded" />
              <div className="px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-xs font-semibold text-cyan-300">
                {shadowResult.similarity >= 85 ? "Excellent Accent!" : shadowResult.similarity >= 60 ? "Good Try!" : "Check Auditory Again"}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
