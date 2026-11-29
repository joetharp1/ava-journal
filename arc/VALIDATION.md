# Companion calendar validation — 29 November 2026

Status: review build **0.4.0-review.1**, not deployed to the live VPS. Activation locked.

## Automated checks

`ST_SOURCE=/workspace/scratch/a76efe577a54/research/st npm test`

133 tests passed, zero failures and zero skips. ST contract checks used the locally
inspected 1.19.0 source at commit 7e8663cd9c184a550b37238218bdd32c6efc68e9.

Coverage includes:
- Original journal core, runtime, profiles and in-chat tool regression tests.
- Byte-exact preservation of Danny's fixed journal instruction/read-back fixtures.
- Four independent character files and settings; per-user isolation; OFF defaults.
- Server approval lock rejects enable and encounter recording.
- Explicit trying confirmation, one open encounter, duplicate completion, changed
  retry facts, pruned receipts, stable sequence and wrong-chat/identity rejection.
- Atomic persistence, failure recovery, revision conflicts and repeated requests.
- Calendar DST/leap days, pregnancy boundaries, 273–287-day curve, forced birth,
  persisted catch-up cursor and postpartum day-84 handoff/day-93 fertile boundary.
- Modest optional period cues; pending versus unsuccessful cycle history after
  short-term receipts have been pruned.
- Hidden conception, safe tool acknowledgements, manual discovery and removal of
  odds/seeds/receipts from model context.
- Quiet mode suppresses fresh context while dates progress; OFF stops random work.
- Private journal uses its saved owner while a different companion's chat is open.

`CHROMIUM_EXECUTABLE=/tmp/chromium node tests/browser.cjs`

Passed in headless Chromium using a local HTTP fixture, real extension code and real
calendar server handlers with disposable local data. ST/AI/file service interfaces
were mocked. This does not use or alter the production VPS or call paid providers.

Browser checks exercised existing storage checks, failures, normal-context capture,
manual/automatic journals, word-count retries, independent profiles, discard on
resume, Data Bank exclusion, reload and backfill. New calendar checks configured
all four profiles OFF, enabled them only in the isolated test server, confirmed a
trying encounter, exercised the registered tool, suppressed context in quiet mode,
and checked no horizontal overflow at widths 320, 393, 709 and 1440 pixels.

Syntax checks for browser/server entry points and `git diff --check` passed.

## Still required at installation/activation

- Verify backup and live extension revision before replacing either copy.
- Install matching frontend/server copies and inspect actual plugin startup.
- Bind exact live character identities and agree/review each starting date.
- Keep release gate and all four profiles OFF until Joe's final approval.
- After approval, verify a live provider tool round trip with Joe. No live Venice,
  Anam or ElevenLabs round trip was performed for this calendar review.

The server has no scheduled narrator or background provider calls. On-access date
catch-up is intentional. Single-process file transactions are required; do not use
multiple ST processes against the same calendar directory.
