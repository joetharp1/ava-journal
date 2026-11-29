import { derive, daysBetween, periodSymptoms } from './core.mjs';

// Only this projection may be included in model context. Administrative records
// retain diagnostic receipts, but tools and generation requests never receive them.
export function conversationState(record, today) {
    if (!record.enabled || record.quiet) return null;
    const raw = derive(record, today);
    let state;
    if (record.arcType === 'pregnancy' && !record.discovered) {
        const day = daysBetween(record.discoveryCycleStart || record.conceptionDate, today) + 1;
        state = { date: today, timezone: record.timezone, arcType: 'cycle', day,
            stage: day > 28 ? 'awaiting discovery' : 'cycle',
            bleeding: day <= 5, symptoms: periodSymptoms(record.avatar, today, day),
            knowledge: 'No pregnancy result has been established in conversation. Do not infer or announce one.' };
    } else {
        const { date, timezone, arcType, day, stage, bleeding, symptoms, symptomsEasing, belly } = raw;
        state = { date, timezone, arcType, day, stage, bleeding, symptoms, symptomsEasing, belly };
    }
    state.recentCycles = (record.cycleHistory || []).filter(c => c.outcome === 'no-conception').slice(-3)
        .map(c => ({ startDate: c.startDate, tried: true, outcome: 'Cycle ended without conception' }));
    state.personalNotes = (record.personalNotes || []).slice(-8);
    state.guidance = 'Calendar details are background to your shared day. No probabilities or mechanics in conversation. Symptoms are gentle optional cues, with symptom-free moments. Preserve feelings actually expressed; do not prescribe hostility, guilt or a fixed emotional reaction. Journal entries may be about ordinary life and need not mention the calendar.';
    return state;
}
