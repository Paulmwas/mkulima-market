/* Optional second model for Ask Mkulima AI: Anthropic Claude, using the same prompt and tools as Gemini.
   The API key stays on the server. */
const Anthropic = require('@anthropic-ai/sdk');

// Models that can hand a safety refusal to a fallback model inside the same request.
const HAS_FALLBACKS = /^claude-(fable-5|opus-5|sonnet-5-5)/;

module.exports = function createClaude({ apiKey, model, system, tools }) {
  const client = new Anthropic({ apiKey, timeout: 25000, maxRetries: 1 });
  const toolDefs = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));

  // history: [{ role, content }]; the last entry is the new user turn. images: [{ mime, data }].
  return async function askClaude(history, images, runTool) {
    const turns = history.slice(history.findIndex((m) => m.role === 'user')); // must start with the user
    const messages = turns.map((m, i) => ({
      role: m.role,
      content: i === turns.length - 1 && images.length
        ? [...images.map((x) => ({ type: 'image', source: { type: 'base64', media_type: x.mime, data: x.data } })), { type: 'text', text: m.content }]
        : m.content
    }));

    for (let round = 0; ; round++) {
      const params = { model, max_tokens: 16000, system, tools: toolDefs, messages };
      if (!/haiku-4/.test(model)) params.output_config = { effort: 'low' }; // short chat answers
      const reply = HAS_FALLBACKS.test(model)
        ? await client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }).finalMessage()
        : await client.messages.stream(params).finalMessage();
      if (reply.stop_reason === 'refusal') return null;

      const calls = reply.content.filter((b) => b.type === 'tool_use');
      if (reply.stop_reason !== 'tool_use' || !calls.length || round === 4) {
        return reply.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
      }
      messages.push({ role: 'assistant', content: reply.content }); // unchanged, as the API requires
      const results = [];
      for (const call of calls) {
        results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(await runTool(call.name, call.input)) });
      }
      messages.push({ role: 'user', content: results });
    }
  };
};
