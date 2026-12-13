# Clinical Judgment Update — pilot and rollout
## Intent
Stop expanding the case count until the existing twenty cases reward reasoning, strategy, and improvement. Preserve authored outcomes, artwork, AP, unlocks, achievements and saves. This is a game assessment, not a clinical competency measure.

## CASE 001 pilot
The existing best ending requires source control and the designated antimicrobial by turn 2, allergy history, CBC, and CRP or organ function assessment. Two candidate routes under the existing four-AP budget:
| Turn | Evidence first | Treatment first |
| --- | --- | --- |
| 1 | H-03 (1), I-03 (2), optional H-01 (1) | H-03 (1), T-02 (2), optional H-01 (1) |
| 2 | T-02 (2), T-08 (2) | I-03 (2), T-08 (2) |
| 3 | LAB-01 (2), LAB-02 (2) | LAB-01 (2), LAB-02 (2) |
| 4 | Complete | Complete |

Both routes appear to meet the authored A predicates. These are internal game routes, not treatment recommendations. Browser replay must confirm action visibility, state changes and ending. Do not expose this table to players before completion.

Every CASE 001 ending shows the final clinical review after the story and before replay. Report includes outcome, grade, actual action order, timing of interventions, goals, recorded AP and tests, improvement notes, and expandable timeline. The original engine remains the source of truth for outcomes and achievements. S/A/B/C/F are provisional mapping: A -> S, A2 -> A, C -> B, B -> C, death -> F. The fictional severe medication reaction caps a surviving review at B; recovery is still recognized. AP is descriptive, not a reward for skipping necessary care. The Case 001 flow lacks an explicit diagnosis submission, so no diagnosis-accuracy score is invented. Save the latest report and highest grade (keep the prior best on ties). Old incomplete traces are marked incomplete; do not invent historical action timing.

## Required rollout: CASE 002–020 and JSON engine
1. Define stable action IDs and structured completed-action events for each case; distinguish order, result receipt, and treatment response. Persist trace in checkpoint; validate old saves and replay without double counting.
2. Audit each case's actual rules, clinically justified alternatives, and safety-critical prerequisites. Use route witnesses to test at least two meaningful successful routes where supported; document cases with medically constrained routes instead of inventing alternatives. Do not alter endings, AP, or treatment gates without a separately reviewed case-specific change.
3. Introduce a per-case assessment policy (diagnosis if submitted; evidence obtained before decision; timely treatment; safety; resource efficiency only after necessary actions; patient outcome). No numerical clinical-competency claim. No single global AP threshold. No guesswork about unobserved patient state.
4. Mandatory report on every final ending, including early death or emergency ending. Story first; report separate, then replay/navigation. Show actual successes, concrete improvement points and timeline. For cases with submitted diagnosis, compare to authored diagnosis; for cases without, report evidence rather than presumed accuracy. Do not leak undiscovered branches or new cases.
5. Store latest and best per case; show grades in case selection/progress page. Keep original ending IDs and achievement semantics. Add optional post-clear special goals that never require unsafe actions. Add profile tendencies only after enough observed cases; do not label unmeasured attributes.
6. Verify deterministic grading, all existing ending routes and unlocks, data migration, no duplicate completion, stale tabs, reset, keyboard and mobile viewport, and existing localization. Add end-to-end tests for each case, plus non-medical player playtesting. Do not publish to production until checked.

## Pilot verification status
Pure evaluator logic exercised for two orders, adverse-event cap, death and legacy trace behavior. Automated regression test file is supplied but full Node/browser suite and actual route replays still need execution in the repository checkout. The prototype deliberately does not re-author the cases or claim game-wide rollout.

## Free-form reasoning board
CASE 001 displays only actual acquired history, investigation and record events. The initial graph has no edges. Two cards selected in succession toggle an undirected link; any acquired pair is permitted, with no semantic validation or score impact. Repeated tests remain separate cards, and chronological event indices preserve identity as new events arrive. Link data resides in the existing checkpoint and is read-only after completion. The final report records the player-authored connections, not presumed conclusions. The initial implementation uses a responsive card grid rather than free positioning. Model checks passed during authoring; browser rendering, actual checkpoint resume and full regression suite still require execution. Expand to other cases only after their event/result interfaces are audited.

### Player-authored sticky notes
The + 새 메모 control creates a free-text note card. Any memo may connect to an acquired clue or another memo; editing preserves its ID and links; deletion removes only incident edges. Notes and their sequence counter are checkpointed. All surviving notes, including unlinked ones, appear verbatim in the final report as player text, not diagnostic conclusions. No AP cost or score effect. Limits are provisional: 40 notes per session, 500 characters each. No free drag positioning in this pilot. Node and browser tests still require execution.

### Connector readability
Connectors now use orthogonal obstacle-avoiding paths through card gutters rather than center-to-center lines. Matching connection numbers appear on both cards and the connection list. Selecting a card's connection control or one list entry dims unrelated cards and lines; reset focus with 전체 연결 보기. Routes may share a corridor or cross other lines on dense boards, so focus and numbered endpoints disambiguate them. No graph or scoring changes. Pure routing checks passed for 181 pairs across three synthetic layouts (two and three columns); browser/mobile rendering remains unverified.

### Free-position canvas (supersedes fixed grid limitation)
The CASE 001 board now uses saved absolute coordinates with a dedicated pointer drag handle for mouse/touch and arrow-key movement (Shift for larger steps). Cards can move to arbitrary unoccupied coordinates within a logical 860 px wide canvas. The scrollable viewport works horizontally and vertically; a button expands the vertical workspace. Cards have an 18 px collision clearance so connections can route around them. New clues and memos occupy available slots without shifting existing cards. Layout is saved on completed moves, repaired if legacy positions are invalid, and reset with a new run. Auto arrange changes only layout after confirmation, not edges or notes. During drag only the moved card's incident edges are rendered to reduce computation; all connections return on release. Pure layout checks against the committed code covered free move, overlap rejection, stable placement, serialized restoration, rerouting, 60-card placement, bounds and repair. Full browser/touch and performance verification are pending. The canvas is not infinite and has no zoom or edge auto-scroll in this pilot.
