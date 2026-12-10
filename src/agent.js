// AI agent connect: runs a portfolio analysis with the visitor's OWN Anthropic API key, straight from
// the browser to api.anthropic.com. There is no StrataPM backend: the key is held in memory for this
// one request, never stored, logged or sent anywhere else. The SDK is loaded only when someone runs
// an analysis, so it adds nothing to the normal page load.
//
// public/js/app.js (a classic script) calls window.StrataAgent.analyse(...).

const MODEL = 'claude-opus-5-5';

async function analyse({ apiKey, system, prompt, onText, signal }) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({
    apiKey,
    // Needed for any browser call. Acceptable here because the key is the visitor's own,
    // typed into this page, and only ever sent to Anthropic.
    dangerouslyAllowBrowser: true,
    maxRetries: 1,
  });

  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: 'medium' },
      // If the model declines, the API retries on a fallback model it chooses.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: prompt }],
    },
    { signal },
  );

  stream.on('text', (delta) => onText && onText(delta));
  const message = await stream.finalMessage();
  return {
    stopReason: message.stop_reason,
    refusal: message.stop_reason === 'refusal' ? message.stop_details : null,
    model: message.model,
    usage: message.usage,
  };
}

function describeError(err, Anthropic) {
  if (!Anthropic) return err && err.message ? err.message : String(err);
  if (err instanceof Anthropic.AuthenticationError) return 'The API key was rejected. Check it and try again.';
  if (err instanceof Anthropic.PermissionDeniedError) return 'This API key does not have access to the model.';
  if (err instanceof Anthropic.RateLimitError) return 'Rate limited by the API. Wait a moment and try again.';
  if (err instanceof Anthropic.APIUserAbortError) return 'Analysis stopped.';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach api.anthropic.com. Check your connection or any network filter.';
  if (err instanceof Anthropic.APIError) return `API error ${err.status ?? ''}: ${err.message}`;
  return err && err.message ? err.message : String(err);
}

window.StrataAgent = {
  model: MODEL,
  async analyse(opts) {
    try {
      return { ok: true, ...(await analyse(opts)) };
    } catch (err) {
      let Anthropic = null;
      try { ({ default: Anthropic } = await import('@anthropic-ai/sdk')); } catch (e) { /* SDK failed to load */ }
      return { ok: false, error: describeError(err, Anthropic) };
    }
  },
};
