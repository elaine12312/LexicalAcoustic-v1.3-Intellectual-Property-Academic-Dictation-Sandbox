import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { SentenceAnalysis, QuizQuestion, RelatedSentence } from "./src/types.js";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini API Client
let ai: GoogleGenAI | null = null;
const API_KEY = process.env.GEMINI_API_KEY;

if (API_KEY) {
  try {
    ai = new GoogleGenAI({
      apiKey: API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Gemini API client initialized successfully.");
  } catch (err) {
    console.error("Error initializing Gemini API:", err);
  }
} else {
  console.log("No GEMINI_API_KEY environment variable found. App will run in static fallback mode.");
}

// Default Sentence details for swift, perfect loading
const DEFAULT_SENTENCE = "The problem was that the patentees invented a particular type of invention—a species—and then tried to patent a broader class of inventions—a genus.";

const fallbackAnalysis: SentenceAnalysis = {
  sentence: DEFAULT_SENTENCE,
  translation: "问题在于，专利权人发明了一种特定保护范围的发明（下位概念/“种”），随后却试图为一个更广泛类别的发明（上位概念/“属”）申请专利。",
  ipa: "[ðə ˈprɒbləm wɒz ðæt ðə ˌpætənˈtiːz ɪnˈvɛntɪd ə pəˈtɪkjʊlə taɪp ɒv ɪnˈvɛnʃən—ə ˈspiːʃiːz—ænd ðɛn traɪd tuː ˈpætənt ə ˈbrɔːdə klɑːs ɒv ɪnˈvɛnʃənz—ə ˈdʒiːnəs]",
  grammarBreakdown: [
    {
      phrase: "The problem was that...",
      explanation: "Classic subject-linking-predicative structure (主系表结构). 'that' introduces an elegant predicative clause explaining what the core issue was."
    },
    {
      phrase: "...invented a particular type of invention — a species...",
      explanation: "Verb-object structure. The dash introduces 'a species' as an elegant appositive (同位语) identifying the specific 'particular type of invention'."
    },
    {
      phrase: "...and then tried to patent a broader class of inventions — a genus.",
      explanation: "Compound predicate segment linked by 'and'. 'a genus' acts as another distinct appositive for 'a broader class of inventions'."
    }
  ],
  vocabulary: [
    {
      word: "patentees",
      partOfSpeech: "n.",
      phonetic: "/ˌpætənˈtiːz/",
      definition: "专利权人，专利所有人。Person(s) to whom a letter patent or patent privilege has been granted.",
      example: "The patentees filed an infringement lawsuit against the competitor."
    },
    {
      word: "species",
      partOfSpeech: "n. (pat.)",
      phonetic: "/ˈspiːʃiːz/",
      definition: "专利中的下位概念（种）。A single, specific embodiment or compound within a larger category.",
      example: "The patent described copper explicitly, which represents a single species of active electrical metal."
    },
    {
      word: "genus",
      partOfSpeech: "n. (pat.)",
      phonetic: "/ˈdʒiːnəs/",
      definition: "专利中的上位概念（属）。A broader, generic category encompassing multiple related species under a joint claim.",
      example: "A genus claim protects a class of chemicals rather than just one specific molecular formula."
    },
    {
      word: "broader",
      partOfSpeech: "adj.",
      phonetic: "/ˈbrɔːdə/",
      definition: "更宽泛的，范围更大的。Wider or more comprehensive in scope.",
      example: "They attempted to carve out a broader boundary of monopoly over the market."
    }
  ],
  patentConceptExplanation: "In intellectual property law, 'Genus' (上位/属) and 'Species' (下位/种) represent a critical concept of structural scope. A 'species' is a distinct technical setup (e.g., using copper), while a 'genus' is a broad class encompassing thousands of possibilities (e.g., using any metal). The conflict arises when a patentee creates one concrete 'species' but claims the entire 'genus'—which is often struck down due to 'over-claiming' (lack of written description or enablement)."
};

const fallbackQuestions: QuizQuestion[] = [
  {
    id: "q1",
    question: "According to the phrase, what kind of invention did the patentees actually invent?",
    type: "multiple-choice",
    options: [
      "A broad genus of multiple inventions",
      "A particular, specific species of invention",
      "An invalid and unpatentable concept",
      "A secondary class of foreign designs"
    ],
    correctAnswer: "A particular, specific species of invention",
    explanation: "The text says 'the patentees invented a particular type of invention—a species'. They only invented the specific species, not the whole genus."
  },
  {
    id: "q2",
    question: "What did the patent holders try to claim in their patent application?",
    type: "multiple-choice",
    options: [
      "Only the narrow species they developed",
      "A broader class of inventions—a genus",
      "A licensing agreement with competitors",
      "The complete omission of legal terms"
    ],
    correctAnswer: "A broader class of inventions—a genus",
    explanation: "The text states 'and then tried to patent a broader class of inventions—a genus'. They tried to secure a vast monopoly going beyond what they actually made."
  },
  {
    id: "q3",
    question: "True or False: In patent litigation, 'genus' represents a narrower scope than 'species'.",
    type: "true-false",
    options: ["True", "False"],
    correctAnswer: "False",
    explanation: "False. A 'genus' represents a broader, generic class, whereas 'species' represents a specific, narrow embodiment or individual type."
  },
  {
    id: "q4",
    question: "Listen to the sentence and type the missing word: 'The problem was that the __________ invented a particular type...'",
    type: "fill-blank",
    correctAnswer: "patentees",
    explanation: "The correct word is 'patentees' (plural), meaning the holders of the patent."
  }
];

const fallbackRelated: RelatedSentence[] = [
  {
    id: "r1",
    sentence: "An enablement defense asserts that the patent's specification does not adequately teach a person skilled in the art how to make and use the claimed genus.",
    translation: "充分公开抗辩（Enablement Defense）主张，专利说明书未能充分教授本领域技术人员如何制造和使用所声称的上位概念（属）。",
    keyVocabulary: ["enablement (充分公开)", "specification (说明书)", "skilled in the art (本领域技术人员)"],
    explanation: "Introduces the legal consequence: if you patent a genus but only teach a species, the patent might be invalid for lack of enablement."
  },
  {
    id: "r2",
    sentence: "While they disclosed copper and silver, they cannot claim every conductive element in the periodic table without further experimentation.",
    translation: "尽管他们披露了铜和银（种），但由于缺乏进一步实验，他们不能声称期表中的所有导电元素（属）。",
    keyVocabulary: ["disclosed (披露/公开)", "conductive (导电的)", "experimentation (实验)"],
    explanation: "An illustrative example of the species (copper/silver) vs genus (all conductive elements) patent claim rule."
  },
  {
    id: "r3",
    sentence: "The Federal Circuit ruled that the broad claim was invalid because it encompassed countless untested chemical species.",
    translation: "联邦巡回法院裁定，该项宽泛权利要求无效，因为它包含了无数未经测试的化学种。",
    keyVocabulary: ["Federal Circuit (联邦巡回法院)", "encompassed (包括/包含)", "untested (未经测试的)"],
    explanation: "A judicial outcome sentence that ties directly into the 'species' vs 'genus' patent conflict scenario."
  }
];

// --- API ENDPOINTS ---

// Download audio MP3 via translation TTS service proxy
app.get("/api/download-audio", async (req, res) => {
  const { q, lang } = req.query;
  if (!q || typeof q !== "string") {
    return res.status(400).send("Missing text query 'q'.");
  }

  const langStr = typeof lang === "string" ? lang : "en";

  // Construct Google's TTS translation API query
  // tl is the language, tw-ob allows stable automated integration
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(langStr)}&client=tw-ob&q=${encodeURIComponent(q)}`;

  try {
    const fetchResponse = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });

    if (!fetchResponse.ok) {
      throw new Error(`TTS server responded with status: ${fetchResponse.status}`);
    }

    const arrayBuffer = await fetchResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Disposition", `attachment; filename="lexical-audio.mp3"`);
    res.send(buffer);
  } catch (err: any) {
    console.error("Audio proxy download error:", err);
    res.status(500).send(`Failed to generate MP3 download: ${err.message}`);
  }
});

// 1. Analyze Sentence
app.post("/api/analyze", async (req, res) => {
  const { sentence } = req.body;
  
  if (!sentence || sentence.trim() === "" || sentence.trim() === DEFAULT_SENTENCE) {
    return res.json(fallbackAnalysis);
  }

  // If we don't have an AI key, we can't do custom generation. Return fallback explaining this.
  if (!ai) {
    return res.status(400).json({ 
      error: "Gemini API key not configured. Custom sentence analysis is unavailable, but the default patent lesson is ready!",
      fallback: fallbackAnalysis 
    });
  }

  try {
    const prompt = `You are a world-class English language scholar and professional translation tutor.
Analyze this English sentence for intermediate-to-advanced learners:
"${sentence}"

Please provide a highly polished analysis in JSON format conforming EXACTLY to the specified schema.
Make sure the explanations are structured, professional, clear, and include a brief background explanation if the sentence touches on specific professional fields (e.g. law, physics, medicine, patent law, business, etc.).
Make sure IPA symbols are standard IPAs.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sentence: { type: Type.STRING },
            translation: { type: Type.STRING, description: "Elegant, polished Chinese translation." },
            ipa: { type: Type.STRING, description: "Polished phonetic transcription in standard IPA brackets." },
            grammarBreakdown: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phrase: { type: Type.STRING, description: "Grammatical clause or phrase from the sentence." },
                  explanation: { type: Type.STRING, description: "Brief learning notes and syntactic role." }
                },
                required: ["phrase", "explanation"]
              }
            },
            vocabulary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING, description: "Key vocab word." },
                  partOfSpeech: { type: Type.STRING, description: "E.g. or n., v., adj., pat." },
                  phonetic: { type: Type.STRING, description: "Phonetic representation." },
                  definition: { type: Type.STRING, description: "Human friendly meaning, with Chinese translated key." },
                  example: { type: Type.STRING, description: "A simple realistic example sentence." }
                },
                required: ["word", "partOfSpeech", "phonetic", "definition", "example"]
              }
            },
            patentConceptExplanation: { type: Type.STRING, description: "If the sentence touches on legal/patent or complex professional terminology, explain the context clearly in Chinese. Otherwise, provide a general academic term insight." }
          },
          required: ["sentence", "translation", "ipa", "grammarBreakdown", "vocabulary"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from AI");
    
    const parsedData = JSON.parse(text);
    res.json(parsedData);
  } catch (err: any) {
    console.error("Gemini Analyze Error:", err);
    res.status(500).json({ 
      error: "Failed to generate AI analysis. Running with fallbacks.", 
      message: err.message,
      fallback: fallbackAnalysis 
    });
  }
});

// 2. Generate questions for a given sentence
app.post("/api/generate-questions", async (req, res) => {
  const { sentence } = req.body;
  
  if (!sentence || sentence.trim() === "" || sentence.trim() === DEFAULT_SENTENCE) {
    return res.json(fallbackQuestions);
  }

  if (!ai) {
    return res.json(fallbackQuestions);
  }

  try {
    const prompt = `Based on the following English sentence, generate 4 listening comprehension, listening fill-in-the-gap, or true/false understanding questions:
"${sentence}"

Conform strictly to the JSON schema. Ensure:
- 'type' is one of: 'multiple-choice', 'true-false', 'fill-blank'.
- For 'fill-blank', the correctAnswer should be a single important word from the sentence itself, and the question should instruct the user to fill in the blank. E.g., 'What is the missing word: ...'
- Provide clear and supportive explanations in Chinese for each question.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              question: { type: Type.STRING, description: "The quiz question. E.g. 'What does X refer to?' or 'Fill in the gap...'" },
              type: { type: Type.STRING, description: "One of: 'multiple-choice', 'true-false', 'fill-blank'." },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Array of options. For true-false, use ['True', 'False']. For multiple-choice, supply exactly 4 options. For fill-blank, omit or leave empty."
              },
              correctAnswer: { type: Type.STRING, description: "The exact matching correct option (for multiple-choice/true-false) or exact word (for fill-blank)." },
              explanation: { type: Type.STRING, description: "Clear explanation of the vocabulary, grammar, or logic point in Chinese, aiding the student." }
            },
            required: ["id", "question", "type", "correctAnswer", "explanation"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from Quiz endpoint");
    
    const parsedData = JSON.parse(text);
    res.json(parsedData);
  } catch (err: any) {
    console.error("Gemini Quiz Error:", err);
    res.json(fallbackQuestions);
  }
});

// 3. Generate related practice sentences
app.post("/api/generate-related", async (req, res) => {
  const { sentence } = req.body;
  
  if (!sentence || sentence.trim() === "" || sentence.trim() === DEFAULT_SENTENCE) {
    return res.json(fallbackRelated);
  }

  if (!ai) {
    return res.json(fallbackRelated);
  }

  try {
    const prompt = `Based on this seed English listening sentence:
"${sentence}"

Generate 3 alternative sentences for intermediate/advanced auditory study that build on the same key themes (e.g. patenting, law, specific/general, species/genus logic, etc.).
Conform strictly to the JSON schema. Include elegant Chinese translations and highlighted vocabulary to expand their vocabulary repository.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              sentence: { type: Type.STRING, description: "An elegant English sentence." },
              translation: { type: Type.STRING, description: "Accurate and elegant Chinese translation." },
              keyVocabulary: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of 2-3 key terms with Chinese meaning, e.g. ['disclosure (披露)', 'embodiment (实施例)']"
              },
              explanation: { type: Type.STRING, description: "Why this sentence matches the educational theme and its core learning value." }
            },
            required: ["id", "sentence", "translation", "keyVocabulary", "explanation"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response from Related sentence endpoint");
    
    const parsedData = JSON.parse(text);
    res.json(parsedData);
  } catch (err: any) {
    console.error("Gemini Related Sentence Error:", err);
    res.json(fallbackRelated);
  }
});


// Start Express Dev Server with Vite Integration, otherwise serve static files
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    // Mount Vite's middleware
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`English Listening Practice Server running on http://localhost:${PORT}`);
  });
}

startServer();
