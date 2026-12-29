import { AsyncLocalStorage } from "node:async_hooks";

export interface AIAttempt {
  provider: "groq";
  model: string;
  status: "success" | "failure";
  reason?: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
  contextChars: number;
}

const requestStore = new AsyncLocalStorage<AIAttempt[]>();

export async function withAITelemetry<T>(fn: () => Promise<T>): Promise<{ result: T; attempts: AIAttempt[] }> {
  const attempts: AIAttempt[] = [];
  const result = await requestStore.run(attempts, fn);
  return { result, attempts };
}

export function recordAIAttempt(attempt: AIAttempt): void {
  requestStore.getStore()?.push(attempt);
}
