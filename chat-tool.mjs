import { parseEntry } from './core.mjs';

export const JOURNAL_TOOL = 'WriteJournalEntry';
export const JOURNAL_TOOL_DESCRIPTION = 'Save one new entry in your own journal. Use this when the user asks you to write in your journal, or when a meaningful moment in this conversation gives you something worth reflecting on. Choose naturally; do not write an entry every reply. Write in your established character voice, grounded in the conversation and your existing character instructions. Follow the current character’s journal writing preferences. Supply a short title and a 150–250 word first-person reflective entry, not a message addressed to the user. You cannot choose another character’s journal. Maximum one saved entry per user turn, including retries or regenerated replies. Only say the entry was saved after this tool confirms saved=true. On failure, do not claim success. After saving, continue the conversation naturally; do not paste the whole diary entry into your reply unless asked.';
export const JOURNAL_PARAMETERS = {
    type: 'object', properties: {
        title: { type: 'string', description: 'Three to six words, without punctuation. No TITLE prefix.', maxLength: 160 },
        body: { type: 'string', description: 'The journal entry itself, 150–250 words, in your own voice. Follow your journal writing preferences.', maxLength: 8000 },
    }, required: ['title', 'body'], additionalProperties: false,
};

// Pins the actual user turn without persisting its text in journal metadata.
export function journalTurn(context) {
    const avatar = context.characters?.[context.characterId]?.avatar;
    if (context.groupId || !avatar || !context.chatId || !Array.isArray(context.chat)) return null;
    const index = context.chat.findLastIndex(m => m.is_user && !m.is_system);
    if (index < 0) return null;
    const message = context.chat[index];
    return JSON.stringify([avatar, String(context.chatId), index, message.send_date, message.mes]);
}
export async function turnDigest(turn) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(turn));
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
export function parseToolEntry(args) {
    if (!args || typeof args !== 'object' || Object.keys(args).some(k => !['title', 'body'].includes(k)) ||
        typeof args.title !== 'string' || typeof args.body !== 'string' || args.title.length > 160 || args.body.length > 8000 || /[\r\n]/.test(args.title)) {
        throw new Error('Supply only a short title and a 150–250 word journal body. No entry saved.');
    }
    return parseEntry(`TITLE: ${args.title}\n\n${args.body}`);
}
export function journalReceipt(entry, duplicate = false) {
    return JSON.stringify({ saved: true, duplicate, title: entry.title, date: entry.date, file: entry.url,
        instruction: duplicate ? 'This user turn already has a saved entry. Do not write another; continue the conversation.' : 'Your journal entry is saved. Continue naturally; no need to repeat the diary text.' });
}
export function journalToolInstructions(settings, user) {
    return `JOURNAL TOOL WRITING PREFERENCES — apply only when using ${JOURNAL_TOOL}, not to ordinary conversation. Put the TITLE in the title argument and the entry in the body argument.\n` +
        String(settings.instruction || '').replaceAll('{{user}}', () => user || 'the user').replaceAll('{{char}}', () => settings.name);
}
