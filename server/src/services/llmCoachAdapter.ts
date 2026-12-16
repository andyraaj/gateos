import { env } from '../config/env.js';

export interface DebriefInput {
  mode: 'FEYNMAN_CRITIQUE' | 'ERROR_PATTERN' | 'MNEMONIC';
  subjectCode: string;
  topicTitle: string;
  studentText: string;
  deterministicContext: {
    phase: string;
    topErrorBucket?: string;
    calibrationGap?: number | null;
  };
}

export interface DebriefOutput {
  provider: string;
  usedFallback: boolean;
  feedbackMarkdown: string;
  actionChecklist: string[];
}

function deterministicFallbackDebrief(input: DebriefInput): DebriefOutput {
  const words = input.studentText.trim().split(/\s+/).filter(Boolean).length;

  if (input.mode === 'FEYNMAN_CRITIQUE') {
    const depthHint =
      words < 20
        ? 'Your blurt is quite brief (<20 words). Try writing out the core invariant, boundary conditions, and time/space complexity from memory.'
        : 'Good active recall length! Verify your blurt covers: (1) formal definition/formula, (2) 1 tricky edge case, and (3) why common distractors fail.';
    return {
      provider: 'deterministic-offline',
      usedFallback: true,
      feedbackMarkdown: `**Offline Feynman Audit (${input.subjectCode} — ${input.topicTitle})**\n\n${depthHint}\n\nNext step: compare your scratchpad against the 2-Page Formula Vault and mark any missed edge case as a Red-Star drill.`,
      actionChecklist: [
        'Check boundary/edge cases against 2027 syllabus micro-notes',
        'Convert any missing formula step into a 1-line micro-note',
        'Solve 2 mixed PYQs without looking at solutions',
      ],
    };
  }

  if (input.mode === 'ERROR_PATTERN') {
    return {
      provider: 'deterministic-offline',
      usedFallback: true,
      feedbackMarkdown: `**Offline Error Pattern Audit (${input.subjectCode} — ${input.topicTitle})**\n\nPrimary leak tracked: **${input.deterministicContext.topErrorBucket || 'CONCEPT'}**. Rewrite the root cause as a concrete "If [trigger] → Then [check]" rule in your Top-5 Pre-Test Commandments.`,
      actionChecklist: [
        'Tag the question Red-Star for 3-day cold pen-and-paper re-solve',
        'Verify whether TCS iON MS/MR precision or unit check applies',
      ],
    };
  }

  return {
    provider: 'deterministic-offline',
    usedFallback: true,
    feedbackMarkdown: `**Offline Memory Hook (${input.subjectCode} — ${input.topicTitle})**\n\nAnchor "${input.topicTitle}" using a concrete counter-example + invariant pair rather than rote phrasing. Test yourself cold again in 24 hours.`,
    actionChecklist: [
      'Write 1 contrasting counter-example in the topic micro-note',
      'Schedule next review via FSRS Active-Recall gate',
    ],
  };
}

export async function runBoundedCoachDebrief(input: DebriefInput): Promise<DebriefOutput> {
  if (!env.LLM_API_KEY) {
    return deterministicFallbackDebrief(input);
  }

  const systemPrompt =
    'You are a concise GATE CS & DA study coach. You ONLY provide qualitative Feynman critiques, mistake root-cause insights, or memory hooks based strictly on the provided student text and pre-computed telemetry. Never invent exam scores or override FSRS intervals. Respond in <= 140 words.';
  const userPrompt = `Mode: ${input.mode}\nSubject: ${input.subjectCode}\nTopic: ${input.topicTitle}\nTelemetry: ${JSON.stringify(input.deterministicContext)}\nStudent Input:\n${input.studentText}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    if (env.LLM_PROVIDER === 'openai') {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.LLM_MODEL || 'gpt-4o-mini',
          temperature: 0.3,
          max_tokens: 260,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content) {
          return {
            provider: 'openai',
            usedFallback: false,
            feedbackMarkdown: content,
            actionChecklist: [
              'Log missed insight in Micro-Notes Vault',
              'Rate FSRS confidence honestly after verification',
            ],
          };
        }
      }
    }
    clearTimeout(timeout);
  } catch {
    // Graceful deterministic fallback on timeout / offline / provider failure
  }

  return deterministicFallbackDebrief(input);
}
