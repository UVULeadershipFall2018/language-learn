// Run: node --test alexa/lambda/index.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandText, handle, handler } from './index.mjs';

const SKILL = 'amzn1.ask.skill.test';
const env = { SKILL_ID: SKILL, API_URL: 'https://example.test/api/voice', DEVICE_KEY: 'll_key' };
const intent = (name, query) => ({
  session: { application: { applicationId: SKILL } },
  request: { type: 'IntentRequest', intent: { name, slots: query === undefined ? {} : { query: { name: 'query', value: query } } } },
});

test('rebuilds the sentence for each intent', () => {
  assert.equal(commandText(intent('AddIntent', 'Sofia made her bed').request), 'Sofia made her bed');
  assert.equal(commandText(intent('DeductIntent', '3 dollars from Luiza for ice cream').request), 'minus 3 dollars from Luiza for ice cream');
  assert.equal(commandText(intent('BalanceIntent', 'does Sofia have').request), 'how much does Sofia have');
  assert.equal(commandText(intent('BalanceIntent').request), 'how much');
  assert.equal(commandText(intent('UndoIntent').request), 'undo');
});

test('forwards to the app with the device key and speaks the answer', async () => {
  let sent;
  const fetch = async (url, init) => {
    sent = { url, init };
    return { json: async () => ({ ok: true, speech: 'Added $1.00 for Make bed to Sofia. Sofia has $2.00.' }) };
  };
  const out = await handle(intent('AddIntent', 'Sofia made her bed'), { fetch, env });
  assert.equal(sent.url, env.API_URL);
  assert.equal(sent.init.headers.Authorization, 'Bearer ll_key');
  assert.deepEqual(JSON.parse(sent.init.body), { text: 'Sofia made her bed' });
  assert.equal(out.response.outputSpeech.text, 'Added $1.00 for Make bed to Sofia. Sofia has $2.00.');
  assert.equal(out.response.shouldEndSession, true);
});

test('rejects other skills and unconfigured deployments', async () => {
  const other = { ...intent('AddIntent', 'x'), session: { application: { applicationId: 'amzn1.ask.skill.other' } } };
  await assert.rejects(handle(other, { fetch: async () => {}, env }));
  await assert.rejects(handle(intent('AddIntent', 'x'), { fetch: async () => {}, env: { ...env, SKILL_ID: '' } }));
});

test('launch, help and network errors are spoken, not thrown', async () => {
  const launch = await handle({ session: { application: { applicationId: SKILL } }, request: { type: 'LaunchRequest' } }, { fetch: async () => {}, env });
  assert.equal(launch.response.shouldEndSession, false);
  const broken = await handle(intent('AddIntent', 'Sofia made her bed'), { fetch: async () => { throw new Error('down'); }, env });
  assert.match(broken.response.outputSpeech.text, /could not reach/);
});

test('AWS entry point takes (event, context, callback) without treating the callback as deps', async () => {
  // Real Lambda passes a function as the 3rd argument; with no SKILL_ID configured it must reject, not crash on deps.
  await assert.rejects(handler({ request: { type: 'LaunchRequest' } }, {}, () => {}), /unexpected skill/);
});
