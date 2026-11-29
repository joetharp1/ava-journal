import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { createFileStore } from './server-store.mjs';
import { ArcError, createRecord, dateInZone, derive, setOverride, BELLIES } from './core.mjs';
import { advanceCalendar, beginEncounter, appendEncounter, encounterView, rollPercent } from './coordinator.mjs';
import { conversationState } from './presentation.mjs';

export const info = { id: 'ava-calendar', name: 'Companion Calendar', description: 'Separate opt-in calendars; activation locked until owner approval.' };
// Installing the review build never unlocks activation. Only an explicit server
// release setting after Joe's approval can make the owner Enable control usable.
export function registerRoutes(router, { store = createFileStore(), now = Date.now, id = randomUUID, decide = rollPercent,
    activationAllowed = process.env.COMPANION_CALENDAR_APPROVED === 'true' } = {}) {
    const today = r => dateInZone(now(), r.timezone);
    const live = r => activationAllowed && r.enabled === true;
    const wrap = action => (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        try {
            const root = req.user?.directories?.root;
            if (!req.user?.profile?.handle || !root) throw new ArcError('Authenticated user required.', 'AUTH', 401);
            const b = req.body;
            if (!b || typeof b !== 'object' || Array.isArray(b) || typeof b.avatar !== 'string' || !b.avatar || b.avatar.length > 256) throw new ArcError('Character identity required.');
            // ST permits a relative DATA_ROOT; resolve only its trusted middleware value.
            return res.json(action(store.forAvatar(b.avatar), path.resolve(root), b));
        } catch (error) {
            return res.status(error.status || 500).json({ error: error instanceof ArcError ? error.message : 'Calendar storage failed.', code: error.code || 'STORAGE' });
        }
    };
    const owned = (e, avatar) => {
        if (!e.record || e.record.avatar !== avatar) throw new ArcError('This character has no configured calendar.', 'NOT_CONFIGURED', 404);
        return e.record;
    };
    const requireLive = r => { if (!live(r)) throw new ArcError('Calendar is off; waiting for Joe’s go-ahead.', 'DISABLED', 409); };
    const advance = r => { if (live(r)) advanceCalendar(r, today(r), decide); };
    const reply = e => ({ revision: e.revision, activationAllowed, enabled: live(e.record), record: e.record,
        encounter: live(e.record) ? encounterView(e.record, today(e.record)) : null,
        state: derive(e.record, today(e.record)) });
    const publicReply = e => {
        const r = e.record, enabled = live(r);
        const encounter = enabled && !r.quiet ? encounterView(r, today(r)) : null;
        return { revision: e.revision, enabled, quiet: !!r.quiet,
            state: enabled ? conversationState(r, today(r)) : null,
            encounter: encounter?.open ? { id: encounter.id, chatId: encounter.chatId, open: true } : null };
    };
    router.post('/state', wrap((s, root, b) => {
        if (!s.read(root).record) return { revision: 0, enabled: false, state: null, encounter: null };
        return publicReply(s.transaction(root, e => advance(owned(e, b.avatar))));
    }));
    router.post('/inspect', wrap((s, root, b) => reply(s.transaction(root, e => advance(owned(e, b.avatar))))));
    router.post('/configure', wrap((s, root, b) => {
        if (b.confirmCharacter !== true || b.expectedRevision !== 0) throw new ArcError('Explicit character confirmation and initial revision required.');
        return reply(s.transaction(root, e => {
            if (e.record) throw new ArcError('Calendar already exists; nothing replaced.', 'CONFLICT', 409);
            e.record = createRecord({ avatar: b.avatar, timezone: b.timezone, arcType: b.arcType,
                startDate: b.startDate, today: dateInZone(now(), b.timezone || 'Europe/London'), id: id() });
        }, 0));
    }));
    for (const operation of ['override', 'clear-override', 'belly', 'preferences', 'discover', 'note', 'begin-encounter']) {
        router.post('/' + operation, wrap((s, root, b) => {
            if (!Number.isSafeInteger(b.expectedRevision)) throw new ArcError('Expected revision required.');
            return reply(s.transaction(root, e => {
                const r = owned(e, b.avatar), date = today(r);
                if (operation === 'preferences') {
                    if (b.enabled !== undefined) {
                        if (typeof b.enabled !== 'boolean') throw new ArcError('Invalid enable setting.');
                        if (b.enabled && !activationAllowed) throw new ArcError('Activation is locked pending Joe’s final go-ahead.', 'LOCKED', 409);
                        r.enabled = b.enabled;
                    }
                    if (b.quiet !== undefined) {
                        if (typeof b.quiet !== 'boolean') throw new ArcError('Invalid quiet setting.');
                        r.quiet = b.quiet;
                    }
                }
                if (operation === 'override') setOverride(r, b.change, date);
                if (operation === 'clear-override') { r.override = null; r.bellyOverride = null; }
                if (operation === 'belly') {
                    if (!BELLIES.includes(b.value)) throw new ArcError('Unknown belly state.');
                    r.bellyOverride = { arcId: r.arcId, value: b.value, anchorDate: date };
                }
                if (operation === 'discover') {
                    requireLive(r);
                    if (r.arcType !== 'pregnancy') throw new ArcError('No pregnancy to mark as discovered.');
                    r.discovered = true; r.discoveryDate = date;
                }
                if (operation === 'note') {
                    if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 1500) throw new ArcError('Enter a note of up to 1,500 characters.');
                    r.personalNotes = [...(r.personalNotes || []), { date, text: b.text.trim() }].slice(-120);
                }
                advance(r);
                if (operation === 'begin-encounter') { requireLive(r); beginEncounter(r, b, date, id); }
            }, b.expectedRevision));
        }));
    }
    router.post('/append-event', wrap((s, root, b) => {
        if (b.event !== 'completed_encounter') throw new ArcError('Unsupported calendar event.');
        const e = s.transaction(root, e => {
            const r = owned(e, b.avatar); requireLive(r);
            advance(r); return appendEncounter(r, b, today(r), decide);
        });
        // A tool gets a neutral acknowledgement, never a roll, odds or diagnosis.
        return { recorded: true, duplicate: !!e.result.duplicate };
    }));
}
export async function init(router) { registerRoutes(router); }
