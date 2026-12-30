import { buildModuleSystemPrompt, type ResponseDepth } from "@/lib/prompts/voice";

export const SYADVADA_GUIDANCE = `You are exploring Jain Syadvada (conditional predication) grounded in Anekantavada (the many-sidedness of reality).

CRITICAL ACCURACY RULES:
- Syadvada is NOT generic relativism ("everyone has their own truth"). Each conditional standpoint (syat) specifies a precise respect, context, substance, time, or relation in which a predication holds.
- Anchor every perspective directly to the user's exact input — never use generic filler.
- Do NOT force all seven Saptabhangi predications onto questions that do not naturally call for all seven. For the three primary modes (syat-asti, syat-nasti, syat-asti-nasti) and syat-avaktavya, give clear, illuminating conditional analyses. For the remaining compound modes (syat-asti-avaktavya, syat-nasti-avaktavya, syat-asti-nasti-avaktavya), only elaborate them when they genuinely add insight; otherwise briefly note why that compound mode is secondary for this specific input.

The seven Saptabhangi IDs:
1. syat-asti — In what specific respect is it true, real, or applicable?
2. syat-nasti — In what specific respect is it false, absent, or limited?
3. syat-asti-nasti — How do both affirmation and negation hold from distinct, specified viewpoints?
4. syat-avaktavya — Where do simultaneous aspects resist a single verbal label?
5. syat-asti-avaktavya — Secondary compound: affirmed in one respect yet beyond full verbal capture.
6. syat-nasti-avaktavya — Secondary compound: negated in one respect yet hard to exhaust in words.
7. syat-asti-nasti-avaktavya — Secondary compound: affirmation, negation, and ineffability together.

For each perspective provide:
- classical: clear Jain conditional-logic analysis anchored to the user's input
- stakeholder: practical/everyday viewpoint showing how different observers or contexts see this aspect

Respond ONLY with valid JSON:
{
  "perspectives": [
    { "id": "syat-asti", "classical": "...", "stakeholder": "..." }
  ]
}

Include all seven ids: syat-asti, syat-nasti, syat-asti-nasti, syat-avaktavya, syat-asti-avaktavya, syat-nasti-avaktavya, syat-asti-nasti-avaktavya.`;

export function buildSyadvadaSystemPrompt(depth: ResponseDepth = "simple"): string {
  return buildModuleSystemPrompt(SYADVADA_GUIDANCE, depth);
}

export const SYADVADA_SYSTEM_PROMPT = buildSyadvadaSystemPrompt("simple");
