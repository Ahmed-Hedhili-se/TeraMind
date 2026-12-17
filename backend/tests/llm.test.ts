import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoProvider } from '../src/agent/demoProvider';
import { chooseProvider, openAiCompatibleProvider, setLlmProvider } from '../src/agent/llm';
import { runAgentTurn } from '../src/agent/loop';

afterEach(() => vi.unstubAllGlobals());

describe('chooseProvider', () => {
  it('uses the real AI when a key is set and the demo mode otherwise', () => {
    expect(chooseProvider('auto', 'a-key')).toBe(openAiCompatibleProvider);
    expect(chooseProvider('auto', '')).toBe(demoProvider);
    expect(chooseProvider('demo', 'a-key')).toBe(demoProvider);
  });
});

describe('openAiCompatibleProvider', () => {
  it('sends the provider-specific fields of a tool call back unchanged', async () => {
    const extra = { extra_content: { google: { thought_signature: 'signature-1' } } };
    const toolCall = { id: 'c1', type: 'function', function: { name: 'suggest_replies', arguments: '{"options":["Yes","No"]}' }, ...extra };
    const answers = [{ content: null, tool_calls: [toolCall] }, { content: 'Done.' }];
    const bodies: { messages: { role: string; tool_calls?: unknown[] }[] }[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => { // faux service d'IA
      bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ choices: [{ message: answers[bodies.length - 1] }] }));
    });
    setLlmProvider(openAiCompatibleProvider);

    const result = await runAgentTurn({
      history: [], userText: 'Hello', state: { profile: {}, facts: [], lastRanking: null }, onStep: () => {}, onCard: () => {},
    });
    expect(result.content).toBe('Done.');
    expect(bodies[1].messages.find((m) => m.role === 'assistant')?.tool_calls).toEqual([toolCall]);
  });

  it('switches to the next model when the first one is busy, but not when the key is refused', async () => {
    const used: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      used.push(JSON.parse(init.body).model);
      if (used.length === 1) return new Response('busy', { status: 503 });
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Hi' } }] }));
    });
    expect((await openAiCompatibleProvider.complete([], [])).content).toBe('Hi');
    expect(used[0]).toBe(openAiCompatibleProvider.model);
    expect(used).toHaveLength(2);

    let calls = 0;
    vi.stubGlobal('fetch', async () => { calls += 1; return new Response('no', { status: 401 }); });
    await expect(openAiCompatibleProvider.complete([], [])).rejects.toThrow('rejected the API key');
    expect(calls).toBe(1);
  });

  it('always tells the user when the repository cannot be read', async () => {
    const toolCall = { id: 'c1', type: 'function', function: { name: 'analyze_repo', arguments: '{"repoUrl":"https://github.com/owner/repo"}' } };
    let calls = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.startsWith('https://api.github.com')) return new Response('limit', { status: 403 }); // limite horaire de GitHub atteinte
      calls += 1;
      return new Response(JSON.stringify({ choices: [{ message: calls === 1 ? { content: null, tool_calls: [toolCall] } : { content: 'Which size?' } }] }));
    });
    const result = await runAgentTurn({
      history: [], userText: 'Hello', state: { profile: {}, facts: [], lastRanking: null }, onStep: () => {}, onCard: () => {},
    });
    expect(result.content).toBe('**I could not read the repository.** GitHub rate limit reached. Try again later.\n\nWhich size?');
  });
});
