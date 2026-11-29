import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerRoutes } from '../arc/server.mjs';
import { createFileStore } from '../arc/server-store.mjs';
import { createArcBridge } from '../arc/client.mjs';
import { saveCalendarBinding } from '../arc/controls.mjs';
import { addDays, createRecord, derive } from '../arc/core.mjs';
const avatars = ['Ava.png', 'Eve March.png', 'Astra.png', 'Mollie.png'];
function harness(t, approved = true, success = false) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'four-calendars-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    let date = '2026-11-29', rolls = 0, seq = 0;
    const store = createFileStore(), routes = new Map();
    registerRoutes({ post: (p, f) => routes.set(p, f) }, { store, activationAllowed: approved,
        now: () => Date.parse(date + 'T12:00:00Z'), id: () => 'calendar-test-' + ++seq,
        decide: () => { rolls++; return success; } });
    const call = (route, body) => {
        let status = 200, data;
        routes.get('/' + route)({ body, user: { profile: { handle: 'joe' }, directories: { root } } },
            { setHeader() {}, status(s) { status = s; return this; }, json(d) { data = d; } });
        return { status, data };
    };
    const api = (route, body) => { const r = call(route, body); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
    const inspect = avatar => api('inspect', { avatar });
    const edit = (route, avatar, extra) => api(route, { avatar, expectedRevision: inspect(avatar).revision, ...extra });
    const configure = avatar => api('configure', { avatar, confirmCharacter: true, expectedRevision: 0, startDate: '2026-11-17' });
    const complete = avatar => {
        const opened = edit('begin-encounter', avatar, { trying: true, chatId: avatar + '-chat' });
        const body = { avatar, chatId: avatar + '-chat', encounterId: opened.encounter.id, event: 'completed_encounter',
            facts: { unprotected: true, penetrative: true, internalCompletion: true } };
        return { result: api('append-event', body), body };
    };
    return { root, store, api, call, inspect, edit, configure, complete, setDate: d => { date = d; }, rolls: () => rolls };
}
test('all four configure independently OFF; server release lock blocks every enable, encounter and tool write', t => {
    const h = harness(t, false);
    for (const avatar of avatars) {
        const r = h.configure(avatar); assert.equal(r.enabled, false);
        assert.equal(h.call('preferences', { avatar, expectedRevision: r.revision, enabled: true }).status, 409);
        assert.equal(h.call('begin-encounter', { avatar, expectedRevision: r.revision, trying: true, chatId: 'chat' }).status, 409);
        assert.equal(h.call('append-event', { avatar, event: 'completed_encounter' }).status, 409);
        assert.equal(h.api('state', { avatar }).state, null);
        assert.equal(h.inspect(avatar).revision, 1);
    }
    assert.equal(h.rolls(), 0); assert.equal(fs.readdirSync(path.join(h.root, 'companion-calendar')).length, 4);
});
test('one companion’s edits, notes, quiet preference and outcome never cross the four exact identities', t => {
    const h = harness(t);
    avatars.forEach(h.configure);
    h.edit('preferences', avatars[1], { enabled: true });
    h.edit('note', avatars[1], { text: 'Eve expressed disappointment and wanted a quiet evening.' });
    h.complete(avatars[1]);
    for (const avatar of [avatars[0], avatars[2], avatars[3]]) {
        const r = h.inspect(avatar); assert.equal(r.revision, 1); assert.equal(r.record.personalNotes.length, 0);
        assert.equal(r.record.encounters.length, 0); assert.equal(r.enabled, false);
    }
    assert.equal(h.rolls(), 1);
});
test('trying confirmation is required; an open encounter cannot be replaced by a repeated Begin press', t => {
    const h = harness(t); h.configure(avatars[0]); h.edit('preferences', avatars[0], { enabled: true });
    let r = h.inspect(avatars[0]);
    assert.equal(h.call('begin-encounter', { avatar: avatars[0], expectedRevision: r.revision, chatId: 'a' }).status, 400);
    r = h.edit('begin-encounter', avatars[0], { chatId: 'a', trying: true });
    assert.equal(h.call('begin-encounter', { avatar: avatars[0], expectedRevision: r.revision, chatId: 'a', trying: true }).status, 409);
    assert.equal(h.rolls(), 0);
});
test('conception remains private until manual discovery; tool replies and model state never contain odds or receipt results', t => {
    const h = harness(t, true, true); h.configure(avatars[0]); h.edit('preferences', avatars[0], { enabled: true });
    const { result, body } = h.complete(avatars[0]);
    assert.deepEqual(result, { recorded: true, duplicate: false });
    assert.deepEqual(h.api('append-event', body), { recorded: true, duplicate: true });
    const hidden = h.api('state', { avatar: avatars[0] });
    assert.equal(hidden.state.arcType, 'cycle'); assert.equal(hidden.encounter, null);
    assert.doesNotMatch(JSON.stringify(hidden), /probability|success|conceptionDate|symptomSeed|receipt/);
    assert.equal(h.inspect(avatars[0]).record.arcType, 'pregnancy');
    h.edit('discover', avatars[0], {});
    assert.equal(h.api('state', { avatar: avatars[0] }).state.arcType, 'pregnancy');
    assert.equal(h.rolls(), 1);
});
test('failed encounter stays pending until the whole cycle ends; continuity persists beyond receipt pruning', t => {
    const h = harness(t); h.configure(avatars[1]); h.edit('preferences', avatars[1], { enabled: true });
    h.complete(avatars[1]);
    assert.equal(h.api('state', { avatar: avatars[1] }).state.recentCycles.length, 0);
    h.setDate('2027-01-10');
    const state = h.api('state', { avatar: avatars[1] }).state;
    assert.equal(state.recentCycles.length, 1);
    assert.equal(h.inspect(avatars[1]).record.encounters.length, 0);
    assert.match(state.guidance, /feelings actually expressed/);
});
test('quiet removes model context and tools while date and outcome progression continue; disable does no random work', t => {
    const h = harness(t, true, true); h.configure(avatars[0]); h.edit('preferences', avatars[0], { enabled: true });
    h.complete(avatars[0]); h.edit('preferences', avatars[0], { quiet: true });
    h.setDate('2026-12-01');
    const quiet = h.api('state', { avatar: avatars[0] });
    assert.equal(quiet.state, null); assert.equal(quiet.encounter, null);
    assert.equal(h.inspect(avatars[0]).state.day, 2);
    h.edit('preferences', avatars[0], { quiet: false });
    assert.ok(h.api('state', { avatar: avatars[0] }).state);
    h.edit('preferences', avatars[0], { enabled: false });
    h.setDate('2027-12-01'); h.api('state', { avatar: avatars[0] }); h.inspect(avatars[0]);
    assert.equal(h.rolls(), 1);
});
test('five period days have repeatable optional cues, no forced hostility, and normal days have no period symptoms', () => {
    const r = createRecord({ avatar: avatars[1], id: 'period-test-1', startDate: '2026-11-29', today: '2026-11-29' });
    for (let d = 0; d < 28; d++) {
        const date = addDays('2026-11-29', d), a = derive(r, date), b = derive(structuredClone(r), date);
        assert.deepEqual(a.symptoms, b.symptoms); assert.equal(a.bleeding, d < 5);
        if (d >= 5) assert.deepEqual(a.symptoms, []);
        assert.doesNotMatch(JSON.stringify(a.symptoms), /temper|hostility|irritability/);
    }
});
test('four saved browser bindings coexist; private journal targets its own owner across a chat switch', async () => {
    const ext = { extension_settings: {} };
    for (const avatar of avatars) await saveCalendarBinding({ ext, avatar, saveSettings: async () => {} });
    assert.deepEqual(Object.keys(ext.extension_settings['ava-calendar'].profiles), avatars);
    let target = { avatar: avatars[2], group: false, chatId: 'astra' }; const calls = [];
    const bridge = createArcBridge({ binding: a => ext.extension_settings['ava-calendar'].profiles[a], target: () => target,
        headers: () => ({}), yaml: { parse: JSON.parse }, fetcher: async (url, opts) => {
            const data = JSON.parse(opts.body); calls.push({ url, data });
            return { ok: true, json: async () => ({ enabled: true, state: { arcType: 'cycle', date: '2026-11-29', ownerMarker: data.avatar } }) };
        } });
    await bridge.forTarget({ avatar: avatars[1], group: false, chatId: 'eve' })('/api/backends/chat-completions/generate', { method: 'POST', body: JSON.stringify({ messages: [] }) });
    assert.equal(calls[0].data.avatar, avatars[1]);
    assert.match(calls[1].data.messages[0].content, /Eve March/); assert.doesNotMatch(calls[1].data.messages[0].content, /Astra/);
});

test('native SillyTavern relative user roots resolve against the server working directory', t => {
    const absolute = fs.mkdtempSync(path.join(os.tmpdir(), 'relative-calendar-'));
    t.after(() => fs.rmSync(absolute, { recursive: true, force: true }));
    const root = path.relative(process.cwd(), absolute), routes = new Map();
    registerRoutes({ post: (p, f) => routes.set(p, f) }, { now: () => Date.parse('2026-11-29T12:00:00Z') });
    let status = 200, result;
    const request = { body: { avatar: 'Eve March.png', confirmCharacter: true, expectedRevision: 0, startDate: '2026-11-29' }, user: { profile: { handle: 'default-user' }, directories: { root } } };
    routes.get('/configure')(request, { setHeader() {}, status(n) { status = n; return this; }, json(v) { result = v; } });
    assert.equal(status, 200); assert.equal(result.enabled, false);
    assert.equal(createFileStore().forAvatar('Eve March.png').read(absolute).record.avatar, 'Eve March.png');
});
