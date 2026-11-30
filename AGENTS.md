# Case actions

- For every case, hide tests and treatments with unmet clinical or story prerequisites. Render them only once those conditions are satisfied. Use the same predicate in the click handler before spending AP.
- Once unlocked, an action can remain visible but disabled when AP or test slots are exhausted, or when the action has already been completed.
- Preserve intentionally selectable incorrect or premature actions when they drive a consequence. In CASE 007, insulin remains selectable before electrolyte correction.
- Verify initial visibility, unlocking, and the intended ending route when adding or changing a gated action.

## Shared clinical reference — season-specific

- Season 1 (CASE 001–010) shares `case-reference.js`. Keep its existing coverage intact, and correct factual errors if needed.
- Starting with Season 2 (CASE 011 onward in that season), create and maintain a separate clinical reference (planned filename: `case-reference-season2.js`). Do not append Season 2 case-specific topics to the Season 1 reference by default. Connect every new Season 2 case to the Season 2 reference; existing Season 1 pages keep their original reference.
- Build the Season 2 reference alongside its cases. Include relevant foundational clinical knowledge from Season 1 when needed so that Season 2 is independently playable; include clinical judgment, triage and resource allocation topics when relevant.
- When adding a case, verify that its diagnosis, relevant comorbidities, plausible differential diagnoses, important investigations and treatment principles are covered in the reference for that season. Keep the reference available to all cases of that season.
- Mix correct and alternative diagnoses by topic at a comparable level of detail. Avoid case numbers, spoiler labels, case-specific results, answer mappings and walkthroughs in player-facing entries.
- Verify the reference is loaded, readable and accessible in each case; record sources and coverage checks in the development log. Clinical accuracy review remains a separate requirement.
