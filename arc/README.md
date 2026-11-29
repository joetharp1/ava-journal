# Companion calendar — 0.4.0-review.1

Review build, 29 November 2026. **OFF. Not deployed or approved for activation.**
Built on the current Character Journals 0.3.0, preserving its in-chat journal tool,
scheduled entries, character instructions, existing journals and receipts.

## Four independent companions

Ava, Eve March, Astra and Mollie can each use the same controls. Binding uses the
selected character's exact SillyTavern avatar identity, never display-name guessing.
Each authenticated user gets separate atomic files under
`<user-root>/companion-calendar/<sha256-avatar>.json`. Records survive reloads and
container restarts when the existing data volume is mounted. The old experimental
`ava-calendar/state.json` is never overwritten or silently migrated.

No dates or character identities have been invented or configured on the live VPS.
Choose/review each companion's starting date when preparing the actual installation.
Creating a calendar saves it OFF. Connecting a device does not enable a calendar.

## Activation and installation

Two matching copies are required: the existing UI extension and the server plugin
whose `package.json.main` points to `arc/server.mjs`. Keep the established extension
folder name `ava-journal`; the server ID remains `ava-calendar` for stable URLs.
There are no production npm dependencies or compilation steps.

The server release gate is OFF unless `COMPANION_CALENDAR_APPROVED=true` is explicitly
set in its environment. Per-character `enabled` also defaults false. Both gates must
be open. Models have no tool for enabling a calendar or modifying its settings.
**Do not set the release environment variable until Joe gives final approval.**

Before a live installation: verify the current journal commit and data backup,
preserve current extension/server copies, install the reviewed commit in both
locations, enable ST server plugins if necessary and deliberately restart ST.
Do not upgrade ST or unrelated avatar/voice/Telegram services. Verify authentication,
plugin loading and all four exact identities. Configure each calendar OFF and review
its dates. Do not start any provider/avatar session during this preparation.

After Joe's final approval, release the server gate, then enable only the agreed
characters. A first enabled access catches up from the saved anchors; review those
dates before enabling. Verify one real provider tool cycle with Joe; deterministic
local checks do not establish Venice's live behavior. Switching a calendar off
removes new context and stops automatic calendar writes/rolls. Quiet mode instead
keeps date progression running while removing calendar context/tools from new replies.
Previously sent chat messages are not erased by either control.

Rollback: switch profiles off, remove/revert only this UI/server change, restore the
previous journal revision and restart if the server copy changed. Keep the private
calendar files; never replace character cards or journal data for rollback.

## Calendar behavior

- Local civil dates in Europe/London by default; no 24-hour timer drift at DST.
- 28-day cycle; period days 1–5 with stable, modest optional symptom cues.
- Fertile days 10–16, peak 13–15. These are virtual calendar mechanics, not medical guidance.
- Joe must confirm that an encounter is explicitly trying to conceive before opening
  its identity. Only one encounter can be open. The model may record three explicit
  completion facts, never create encounters, change dates or set outcomes.
- One durable decision per completed encounter, including ineligible completions.
  Retrying with different facts cannot reroll. Each new trying encounter needs an
  explicit new opening. Internal chances remain 18%, or 25% at peak; multiple
  qualifying encounters produce cumulative chances, not a fixed per-cycle rate.
- Conception stays internal. The model receives no probability, receipt outcome,
  random seed or conception date. Joe's **Mark pregnancy as discovered** control
  releases pregnancy context when discovery has occurred in chat. No automatic
  testing/discovery schedule was agreed, so none has been invented. The private
  administrative view does show underlying state.
- An unsuccessful attempt is pending until its cycle ends. Recent unsuccessful-cycle
  history persists after short-term receipts expire. Personal notes retain reactions
  actually expressed. No fixed hostility, guilt or two-week bad-mood instruction.
- Existing journals remain ordinary personal journals. Calendar context can inform
  them, but does not require calendar reports or create extra automatic entries.
- Persistent day/stage/belly corrections, quiet mode, personal notes and JSON export.
- Pregnancy stages and belly progression preserve the previously reviewed boundaries.
  Birth hazards on days 273–287 are 5,7,10,13,17,22,28,35,43,52,62,72,82,92,100 percent;
  day 287 is forced. These conditional daily hazards have median day 278.
- Postpartum days 0–83 do not permit conception; day 84 becomes cycle day 1,
  with the first fertile day at postpartum day 93.

## Persistence and limitations

One synchronous read/decide/write transaction in the existing single ST Node process,
with fsync and atomic rename, prevents concurrent browser requests from double-rolling.
Manual edits require an expected revision. Corrupt storage fails closed. Private files
are mode 0600. Multi-process writers sharing a directory are not supported.

There is no background narrator or paid provider call from this server. Calendar
catch-up happens on access; visible connected tabs refresh every minute and on focus.
The request bridge replaces stale tagged calendar context before Chat Completion
requests, binds private journals to their saved character, and strips encounter tools
from those private jobs. Group chats are excluded. Connection/model changes that
replace the message array are rejected for connected calendars.
