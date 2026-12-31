// Alexa → /api/voice bridge for the family app ("Family Money").
// Env: API_URL (https://…/api/voice), DEVICE_KEY (ll_…, revocable in the parent area),
//      SKILL_ID (amzn1.ask.skill.… — requests from any other skill are rejected).

const say = (text, { end = true, reprompt } = {}) => ({
  version: '1.0',
  response: {
    outputSpeech: { type: 'PlainText', text },
    ...(reprompt ? { reprompt: { outputSpeech: { type: 'PlainText', text: reprompt } } } : {}),
    shouldEndSession: end,
  },
});

const EXAMPLES = 'For example: tell Family Money that Sofia made her bed. Or: ask Family Money how much does Sofia have.';

/** Rebuild the sentence the app understands from the intent that Alexa matched. */
export function commandText(request) {
  const intent = request.intent ?? {};
  const query = intent.slots?.query?.value?.trim() ?? '';
  switch (intent.name) {
    case 'AddIntent':
      return query;
    case 'DeductIntent':
      return query ? `minus ${query}` : '';
    case 'BalanceIntent':
      return `how much ${query}`.trim();
    case 'UndoIntent':
      return 'undo';
    default:
      return '';
  }
}

/** AWS entry point. (Lambda passes a callback as the 3rd argument, so dependencies live in `handle`.) */
export const handler = (event) => handle(event, { fetch: globalThis.fetch, env: process.env });

export async function handle(event, deps) {
  const { env } = deps;
  const skillId = event?.session?.application?.applicationId ?? event?.context?.System?.application?.applicationId;
  if (!env.SKILL_ID || skillId !== env.SKILL_ID) throw new Error('Request from an unexpected skill');

  const request = event.request ?? {};
  if (request.type === 'LaunchRequest') {
    return say(`Family Money. ${EXAMPLES}`, { end: false, reprompt: 'Say: record, then what happened. For example, record Sofia made her bed.' });
  }
  if (request.type === 'SessionEndedRequest') return { version: '1.0', response: {} };
  if (request.type !== 'IntentRequest') return say('Sorry, I did not get that.');

  const name = request.intent?.name;
  if (name === 'AMAZON.StopIntent' || name === 'AMAZON.CancelIntent') return say('Okay.');
  if (name === 'AMAZON.HelpIntent' || name === 'AMAZON.FallbackIntent') {
    return say(`${EXAMPLES} You can also say: tell Family Money to undo.`, { end: false, reprompt: EXAMPLES });
  }

  const text = commandText(request);
  if (!text) return say(`What happened? ${EXAMPLES}`, { end: false, reprompt: EXAMPLES });

  try {
    const res = await deps.fetch(env.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.DEVICE_KEY}` },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(6000),
    });
    const body = await res.json().catch(() => null);
    return say(body?.speech ?? 'The family app did not answer. Please try again.');
  } catch {
    return say('I could not reach the family app. Please try again in a moment.');
  }
}
