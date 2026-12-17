import { env } from '../config/env';
import { demoProvider } from './demoProvider';

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
  extra?: Record<string, unknown>; // champs propres au fournisseur (signature de Gemini), à renvoyer tels quels
}

export type LlmMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface ToolDefinition {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface LlmReply {
  content: string | null;
  toolCalls: ToolCall[];
  usage: { inputTokens: number; outputTokens: number };
}

export interface LlmProvider {
  readonly model: string;
  isConfigured(): boolean;
  complete(messages: LlmMessage[], tools: ToolDefinition[]): Promise<LlmReply>;
}

export class LlmError extends Error {}
class LlmBusyError extends LlmError {} // panne passagère : un autre modèle ou un nouvel essai peut réussir

const TIMEOUT_MS = 20_000; // au-delà, on essaie le modèle suivant
const ROUNDS = 2; // nombre de passages sur la liste des modèles
const RETRY_DELAY_MS = 4_000;

const models = env.LLM_MODEL.split(',').map((name) => name.trim()).filter(Boolean); // le premier est utilisé, les suivants servent de secours

const apiKey = () => env.LLM_API_KEY; // jamais GITHUB_TOKEN : il ne doit pas partir chez le fournisseur d'IA

export const openAiCompatibleProvider: LlmProvider = {
  model: models[0],
  isConfigured: () => apiKey() !== '',

  async complete(messages, tools) {
    let lastError = new LlmError('The AI service is not configured.');
    for (let round = 0; round < ROUNDS; round++) {
      if (round > 0) await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      for (const model of models) {
        try {
          return await callModel(model, messages, tools);
        } catch (err) {
          if (!(err instanceof LlmBusyError)) throw err; // clé refusée, requête invalide… : inutile de réessayer
          lastError = err;
        }
      }
    }
    throw lastError;
  },
};

async function callModel(model: string, messages: LlmMessage[], tools: ToolDefinition[]): Promise<LlmReply> {
  let res: Response;
  try {
    res = await fetch(`${env.LLM_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ model, messages, tools, tool_choice: 'auto', temperature: 0.2 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new LlmBusyError('The AI service did not answer in time. Please try again.');
  }
  if (res.status === 429) throw new LlmBusyError('The AI service is busy (rate limit reached). Please try again in a minute.');
  if (res.status === 401 || res.status === 403) throw new LlmError('The AI service rejected the API key. Check LLM_API_KEY.');
  if (res.status === 413) throw new LlmError('The conversation is too long for the AI service. Start a new conversation.');
  if (res.status >= 500) throw new LlmBusyError('The AI service is overloaded. Please try again in a minute.');
  if (!res.ok) {
    console.error(`AI service error ${res.status}:`, (await res.text()).slice(0, 500)); // détail visible seulement dans le terminal du backend
    throw new LlmError(`The AI service returned an error (${res.status}).`);
  }

  const text = await res.text();
  let data: {
    choices?: { message?: { content?: string | null; tool_calls?: { id: string; type?: string; function: { name: string; arguments: string } }[] } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  try {
    data = JSON.parse(text);
  } catch {
    throw new LlmError('The AI service returned an unexpected answer. Check LLM_BASE_URL and the API key.');
  }
  const message = data.choices?.[0]?.message;
  if (!message) throw new LlmError('The AI service returned an empty answer.');
  return {
    content: message.content ?? null,
    toolCalls: (message.tool_calls ?? []).map(({ id, type: _type, function: fn, ...extra }) => ({ id, name: fn.name, arguments: fn.arguments, extra })),
    usage: { inputTokens: data.usage?.prompt_tokens ?? 0, outputTokens: data.usage?.completion_tokens ?? 0 },
  };
}

export function chooseProvider(mode: typeof env.LLM_PROVIDER, key: string): LlmProvider {
  if (mode === 'demo') return demoProvider;
  if (mode === 'auto' && key === '') return demoProvider; // pas de clé : mode démo, le chat reste utilisable
  return openAiCompatibleProvider;
}

let current: LlmProvider = chooseProvider(env.LLM_PROVIDER, env.LLM_API_KEY); // choisi par LLM_PROVIDER et LLM_API_KEY dans .env

export function getLlmProvider(): LlmProvider {
  return current;
}

export function setLlmProvider(provider: LlmProvider): void {
  current = provider;
}
