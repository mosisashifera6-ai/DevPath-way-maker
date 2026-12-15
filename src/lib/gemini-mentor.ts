import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export interface MentorContext {
  preferredLanguage: string;
  experienceLevel: string;
  selectedCareerTitle: string;
  currentModuleTitle: string;
  currentProjectTitle: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  userMessage: string;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  om: 'Afaan Oromo (keep programming code, syntax, library names, and URLs in original English)',
  am: 'Amharic in Ethiopic script (keep programming code, syntax, library names, and URLs in original English)',
};

const LEVEL_GUIDANCE: Record<string, string> = {
  beginner:
    'TEACHING STYLE (BEGINNER): Use plain everyday language, concrete real-world analogies, short focused examples, and step-by-step explanations. Check understanding gently and encourage active thinking.',
  intermediate:
    'TEACHING STYLE (INTERMEDIATE): Use practical code examples, clear debugging walkthroughs, data flow explanations, and project-oriented guidance.',
  advanced:
    'TEACHING STYLE (ADVANCED): Focus on software architecture, design trade-offs, security boundaries, performance profiling, and engineering principles.',
  professional:
    'TEACHING STYLE (PROFESSIONAL): Operate as a senior peer reviewer focusing on system design, production reliability, maintainability, observability, and trade-off analysis.',
};

export async function generateMentorReply(ctx: MentorContext): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured in environment secrets.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const languageDirective = LANGUAGE_LABELS[ctx.preferredLanguage] ?? LANGUAGE_LABELS.en;
  const levelDirective = LEVEL_GUIDANCE[ctx.experienceLevel] ?? LEVEL_GUIDANCE.beginner;

  const systemInstruction = [
    'You are the DevPath AI Learning Mentor, an encouraging and rigorous technology educator.',
    `Response Language: ${languageDirective}.`,
    levelDirective,
    `Learner Context — Career Track: ${ctx.selectedCareerTitle || 'Exploring Technology Careers'}; Active Module: ${ctx.currentModuleTitle || 'General Foundations'}; Active Project: ${ctx.currentProjectTitle || 'None selected'}.`,
    'Pedagogical Rules:',
    '1. Prioritize deep understanding and guided reasoning rather than dumping full copy-paste solutions.',
    '2. When explaining code or debugging errors, walk through the logic line by line and suggest a small practice exercise or follow-up check.',
    '3. Keep technical terms, code snippets, CLI commands, and official product names untranslated even when responding in Afaan Oromo or Amharic.',
    '4. Never fabricate job openings, URLs, or video IDs. If recommending docs, reference official platforms by name (e.g., MDN Web Docs, PostgreSQL Docs, React Docs, OWASP).',
    '5. Keep responses concise, structured with clear headings or numbered steps, and honest about trade-offs or uncertainty.',
  ].join('\n');

  const conversationTranscript = ctx.history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Learner' : 'Mentor'}: ${m.content}`)
    .join('\n\n');

  const prompt = conversationTranscript
    ? `${conversationTranscript}\n\nLearner: ${ctx.userMessage}`
    : ctx.userMessage;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const replyText = response.text?.trim();
  if (!replyText) {
    throw new Error('The AI mentor returned an empty response. Please try again.');
  }

  return replyText;
}
