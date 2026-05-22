import React, { useState } from "react";
import { BookOpen, Award, CheckCircle2, Volume2, HelpCircle, Layers, FileText, Clipboard, Check, Share2, Download } from "lucide-react";
import { SentenceAnalysis } from "../types";

interface AnalysisPanelProps {
  analysis: SentenceAnalysis;
  accent: string;
}

export default function AnalysisPanel({ analysis, accent }: AnalysisPanelProps) {
  const [activeTab, setActiveTab] = useState<'vocabulary' | 'grammar' | 'legal' | 'obsidian'>('vocabulary');
  const [copiedNote, setCopiedNote] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  // Specific vocal pronunciation for one word from vocabulary
  const playWordVoice = (word: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.rate = 0.85; // slightly slower for distinct lookup spelling
    if (accent === "US") {
      utterance.lang = "en-US";
    } else if (accent === "UK") {
      utterance.lang = "en-GB";
    } else {
      utterance.lang = "en-AU";
    }
    window.speechSynthesis.speak(utterance);
  };

  // Generate a premium markdown card layout specifically designed for Obsidian
  const generateMarkdownNote = () => {
    const vocabMarkdown = analysis.vocabulary
      .map(v => `- **${v.word}** (${v.partOfSpeech}) *${v.phonetic}* \n  - **释义**: ${v.definition}\n  - **例句**: *"${v.example}"*`)
      .join("\n\n");

    const grammarMarkdown = analysis.grammarBreakdown
      .map((g, i) => `#### 结构断句 #${i + 1}\n- **原句片段**: \`${g.phrase}\`\n- **语法解析**: ${g.explanation}`)
      .join("\n\n");

    const appUrl = typeof window !== "undefined" ? window.location.href : "https://ai.studio/build";

    return `---
tags: [英语学习, 法学英语, 专利法, 精听影子练习]
date: ${new Date().toISOString().split('T')[0]}
topic: ${analysis.sentence.substring(0, 30)}...
---

# 📚 英语听说精读笔记: Patent Law Special

## 1. 核心精听研究句
> **"${analysis.sentence}"**

- **国际音标 (IPA)**: \`${analysis.ipa}\`
- **参考英汉双语翻译**: ${analysis.translation}

---

## 2. 核心法理概念 (Genus vs. Species)
${analysis.patentConceptExplanation || "在本句中涵盖了专利法中十分重要的“上位属概念”与“下位种概念”之争。"}

---

## 3. 专业/学术词汇 (Specialized Vocabulary)
${vocabMarkdown}

---

## 4. 语法与长难句剖析 (Syntactic Analysis)
${grammarMarkdown}

---

## 5. 互动提示与双向互动工具
> 💡 *提示：本笔记可在 Obsidian 中通过内嵌 Iframe 随时启动人声仿真和影子跟读（Shadowing）评测：*
> \`<iframe src="${appUrl}" width="100%" height="700px" style="border:none; border-radius:12px; box-shadow:0 10px 30px rgba(0,0,0,0.1);"></iframe>\`
`;
  };

  const handleCopyNote = () => {
    const text = generateMarkdownNote();
    navigator.clipboard.writeText(text);
    setCopiedNote(true);
    setTimeout(() => setCopiedNote(false), 2000);
  };

  const handleCopyEmbed = () => {
    const appUrl = typeof window !== "undefined" ? window.location.origin : "https://ai.studio/build";
    const iframeSnippet = `<iframe src="${appUrl}" width="100%" height="800px" style="border: 2px solid #1c2e55; border-radius: 16px; background: #070b19;" allow="microphone"></iframe>`;
    navigator.clipboard.writeText(iframeSnippet);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 2000);
  };

  return (
    <div id="analysis-panel" className="bg-[#0b1329] border border-[#1e2d53] rounded-3xl p-6 lg:p-8 text-white shadow-2xl relative">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1c2e55] pb-5 mb-6">
        <div>
          <h3 className="text-lg md:text-xl font-bold font-sans flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-cyan-400" /> Academic Language Analysis (双语精读解析)
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Break down key components, complex grammatical structures, and professional context.
          </p>
        </div>

        {/* Translation Banner inside Header */}
        <div className="bg-[#122045]/60 hover:bg-[#122045]/80 border border-[#1c2e55]/50 rounded-2xl p-3.5 flex-1 max-w-xl md:ml-4">
          <span className="text-xs text-cyan-400 font-semibold block uppercase tracking-wider mb-1">Chinese Translation (参考译文)</span>
          <p className="text-sm text-gray-200 font-sans leading-relaxed">
            {analysis.translation}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-[#0f1b39] pb-3">
        <button
          id="tab-btn-vocabulary"
          onClick={() => setActiveTab('vocabulary')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition ${
            activeTab === 'vocabulary'
              ? "bg-cyan-500/15 text-[#00f2fe] border-b-2 border-cyan-400"
              : "text-gray-400 hover:text-white"
          }`}
        >
          <Award className="w-4 h-4" /> Specialized Vocabulary ({analysis.vocabulary.length})
        </button>

        <button
          id="tab-btn-grammar"
          onClick={() => setActiveTab('grammar')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition ${
            activeTab === 'grammar'
              ? "bg-cyan-500/15 text-[#00f2fe] border-b-2 border-cyan-400"
              : "text-gray-400 hover:text-white"
          }`}
        >
          <Layers className="w-4 h-4" /> Syntactic Breakdown
        </button>

        {analysis.patentConceptExplanation && (
          <button
            id="tab-btn-legal"
            onClick={() => setActiveTab('legal')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition ${
              activeTab === 'legal'
                ? "bg-cyan-500/15 text-[#00f2fe] border-b-2 border-cyan-400"
                : "text-gray-400 hover:text-white"
            }`}
          >
            <FileText className="w-4 h-4" /> Legal Insights (法理分析)
          </button>
        )}

        <button
          id="tab-btn-obsidian"
          onClick={() => setActiveTab('obsidian')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition relative overflow-visible ${
            activeTab === 'obsidian'
              ? "bg-[#8b5cf6]/25 text-[#c4b5fd] border border-[#a78bfa]/40 shadow-[0_0_15px_rgba(139,92,246,0.3)] font-bold ms-auto"
              : "bg-purple-900/20 border border-purple-500/30 text-[#c4b5fd] hover:bg-[#8b5cf6]/20 hover:text-white hover:border-[#a78bfa]/40 ms-auto shadow-md"
          }`}
        >
          <Share2 className="w-4 h-4 text-purple-300 animate-spin" style={{ animationDuration: "6s" }} /> 
          <span className="relative">
            Obsidian 联动与音频工具 (Markdown Note & TTS)
            <span className="absolute -top-3.5 -right-5 bg-gradient-to-r from-pink-500 to-purple-600 text-white text-[8px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-widest animate-bounce">
              NEW
            </span>
          </span>
          <span className="w-2 h-2 rounded-full bg-purple-400 animate-ping absolute -top-1 -left-1" />
        </button>
      </div>

      {/* Content Renderers */}
      <div className="min-h-[220px]">
        {/* Tab 1: Vocabulary */}
        {activeTab === 'vocabulary' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-fadeIn">
            {analysis.vocabulary.map((vocab, i) => (
              <div
                key={i}
                className="bg-[#0c1224] border border-[#172549] hover:border-cyan-500/20 rounded-2xl p-4 transition-all relative group"
              >
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold text-[#00f2fe] uppercase tracking-wide">
                      {vocab.word}
                    </span>
                    <span className="text-xs text-pink-400 font-mono italic">
                      {vocab.partOfSpeech}
                    </span>
                    <span className="text-xs text-gray-500 font-mono select-all">
                      {vocab.phonetic}
                    </span>
                  </div>

                  {/* Play Single word voice button */}
                  <button
                    id={`play-vocab-${vocab.word}`}
                    onClick={() => playWordVoice(vocab.word)}
                    className="w-8 h-8 rounded-lg bg-[#122045] hover:bg-cyan-400 hover:text-gray-950 text-gray-400 flex items-center justify-center transition cursor-pointer"
                    title="Synthesize audio rendering"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs text-gray-300 leading-relaxed font-sans mb-3 pr-2 border-l-2 border-cyan-500/25 pl-2">
                  {vocab.definition}
                </p>

                {vocab.example && (
                  <div className="bg-[#070b16] p-2.5 rounded-xl border border-[#111c3a]">
                    <span className="text-[10px] text-gray-500 font-mono block">SAMPLE EMBODIMENT / 真实例句</span>
                    <p className="text-xs text-gray-400 italic mt-0.5 leading-relaxed">
                      "{vocab.example}"
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tab 2: Syntactic Breakdown */}
        {activeTab === 'grammar' && (
          <div className="flex flex-col gap-4 animate-fadeIn">
            {analysis.grammarBreakdown.map((item, i) => (
              <div
                key={i}
                className="bg-[#0c1224] border border-[#172549] p-4 rounded-2xl flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
              >
                <div className="md:col-span-4 min-w-[240px]">
                  <span className="text-xs bg-[#122045]/60 text-cyan-400 font-mono px-2 py-1 rounded border border-[#1c2e55] inline-block mb-1.5 font-bold">
                    Segment #{i + 1}
                  </span>
                  <p className="text-[#00f2fe] text-sm md:text-base font-medium font-sans max-w-xl">
                    "{item.phrase}"
                  </p>
                </div>
                
                <div className="flex-1 bg-[#122045]/20 p-3.5 rounded-xl border border-[#1d2d53] text-xs text-gray-300 leading-relaxed font-sans">
                  {item.explanation}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Legal Patent Patent-Law Insights */}
        {activeTab === 'legal' && analysis.patentConceptExplanation && (
          <div className="bg-[#0c1224] border border-[#172549] p-6 rounded-2xl animate-fadeIn space-y-4">
            <div className="flex items-center gap-3 border-b border-[#1c2d53] pb-3 text-[#00f2fe]">
              <CheckCircle2 className="w-5 h-5" />
              <h4 className="text-sm font-bold uppercase tracking-wider">The "Genus vs. Species" Patent Dilemma</h4>
            </div>

            <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap font-sans">
              {analysis.patentConceptExplanation}
            </p>

            {/* Visualizing Genus vs Species */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <div className="bg-[#122045]/30 p-4 rounded-xl border border-dashed border-cyan-500/20">
                <span className="text-xs font-bold text-cyan-400 block mb-1">GENUS (大类 / “属”)</span>
                <p className="text-xs text-gray-400 leading-relaxed">
                  A generic group claim protecting all components fitting a global rule. Includes millions of permutations (e.g. "any alkaline element configured with copper"). Extremely broad coverage, prone to invalidation unless justified.
                </p>
              </div>

              <div className="bg-[#122045]/30 p-4 rounded-xl border border-dashed border-pink-500/20">
                <span className="text-xs font-bold text-pink-400 block mb-1">SPECIES (子类 / “种”)</span>
                <p className="text-xs text-gray-400 leading-relaxed">
                  A specific singular physical blueprint actually designed, prototyped, and physicalized in laboratories (e.g. "copper wire plated with 2μm silicon"). Highly secure, fully enabled protection.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Obsidian Toolkit & Audio Guide */}
        {activeTab === 'obsidian' && (
          <div className="bg-[#0c1224] border border-[#172549] p-6 rounded-2xl animate-fadeIn space-y-8">
            <div className="flex items-center gap-3 border-b border-purple-500/20 pb-4 text-[#a78bfa]">
              <Share2 className="w-5 h-5 animate-pulse" />
              <h4 className="text-sm font-bold uppercase tracking-wider">Obsidian Vault Companion System (双向无缝整合)</h4>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Note exporter */}
              <div className="bg-[#122045]/10 border border-purple-500/20 p-5 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="bg-purple-500/10 text-purple-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-purple-500/20 inline-block mb-2">
                    WORKSPACE NOTE
                  </span>
                  <h5 className="text-sm font-bold text-white mb-2">1. 复制 Markdown 精读笔记卡片</h5>
                  <p className="text-xs text-gray-400 leading-relaxed mb-4">
                    一键生存标准 Obsidian 精读模板卡。包含 Frontmatter、音标、翻译、精读词汇库及断句笔记，复制到笔记软件中即开即学：
                  </p>
                </div>
                <button
                  id="copy-obsidian-note-btn"
                  onClick={handleCopyNote}
                  className={`w-full py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                    copiedNote
                      ? "bg-emerald-500 text-white"
                      : "bg-[#8b5cf6] hover:bg-[#7c3aed] text-white shadow-lg shadow-purple-500/10"
                  }`}
                >
                  {copiedNote ? (
                    <>
                      <Check className="w-4 h-4" /> Markdown Note Copied!
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-4 h-4" /> Copy Premium Markdown Card
                    </>
                  )}
                </button>
              </div>

              {/* Live Iframe Embed */}
              <div className="bg-[#122045]/10 border border-cyan-500/20 p-5 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="bg-cyan-500/10 text-cyan-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-cyan-500/20 inline-block mb-2">
                    IFRAME COMPONENT
                  </span>
                  <h5 className="text-sm font-bold text-white mb-2">2. 复制 Obsidian 交互式嵌入看板</h5>
                  <p className="text-xs text-gray-400 leading-relaxed mb-4">
                    利用 Obsidian 原生渲染 HTML 引擎，把本精听应用（包含人声系统、测试题、影子评测）1:1 塞入你的复习面板中，真正实现随时点击即可在 Obsidian 内朗读、影子打分：
                  </p>
                </div>
                <button
                  id="copy-obsidian-embed-code"
                  onClick={handleCopyEmbed}
                  className={`w-full py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                    copiedEmbed
                      ? "bg-emerald-500 text-white"
                      : "bg-[#06b6d4] hover:bg-[#0891b2] text-gray-950 font-black shadow-lg shadow-cyan-500/10"
                  }`}
                >
                  {copiedEmbed ? (
                    <>
                      <Check className="w-4 h-4" /> Embed HTML Copied!
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" /> Copy Obsidian Iframe Code
                    </>
                  )}
                </button>
              </div>

            </div>

            {/* Audio Download Instructions */}
            <div className="bg-[#060a17] border border-[#16213e] p-5 rounded-2xl space-y-3">
              <h5 className="text-base font-bold text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-pink-400" /> 如何离线获取/下载音频 (Audio Synthesis Guide)
              </h5>
              
              <div className="text-xs text-gray-400 space-y-2.5 leading-relaxed font-sans">
                <p>
                  由于现代浏览器标准的安全性隔离，内置的 <code className="text-pink-300">SpeechSynthesis</code> 引擎是通过本地系统（Windows SAPI / macOS Voices）即时进行空气合成和多媒体输出的，不支持直接输出为离线音频物理文件。如需下载，可通过以下几种高度稳定的渠道实现：
                </p>
                <ul className="list-decimal list-inside space-y-1.5 border-l-2 border-slate-700/60 pl-3">
                  <li>
                    <span className="text-white font-semibold">推荐工具录制</span>: 可使用免费优秀的开源虚拟声卡录音工具 (如 <code className="text-cyan-400">Audacity</code>) 或网页内录插件，随时录制极高品质、无环境噪音的纯净音源并保存为 MP3/WAV。
                  </li>
                  <li>
                    <span className="text-white font-semibold">使用 Web TTS 下载插件</span>: 在 Edge / Chrome 商店中，搜索 <code className="text-[#a78bfa]">"Read Aloud"</code> 或其他 Text To Speech (TTS) 插件，安装后，可轻松圈选任何发音文本，并一键在线导出为 Edge Natural Voices MP3。
                  </li>
                  <li>
                    <span className="text-white font-semibold">本地命令流提取</span>: 选中本页生成的 Markdown 卡片后，你也可以将文本放于 Obsidian 自带的 <code className="text-pink-300">TTS Read Aloud</code> 插件中，调用本地苹果/Windows高质量无损引擎在本地实现极速发音和同步复习。
                  </li>
                </ul>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}

