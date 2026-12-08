# Development instructions
Build an iPhone-first, accessible, static progressive web app for a Christmas gift. Prefer plain HTML, CSS and modular JavaScript; no backend, accounts, tracking or paid dependencies. Read REQUIREMENTS.md, ROADMAP.md and docs/DESIGN.md. Use Battle Buddy (stephanielanik/pokemon-battle-buddy) as a read-only reference, never modify it.
- Preserve user data across updates; version schemas and test migrations, export/import validation and recovery. Never silently overwrite data. Use IndexedDB for photos and structured records; avoid storing large images in localStorage.
- Food safety is a release gate. Never invent temperatures, times, shelf life, preservation claims or instructions. Only publish reviewed content with source URLs; distinguish personal recipes from reviewed recipes. See docs/FOOD_SAFETY.md.
- Keep content separate from UI. Render user input safely as text; validate imported data. No external transmission of personal recipes or photos.
- Use relative paths compatible with GitHub Pages project URLs; cache versioned assets and provide offline fallback. Test update behavior without data loss.
- Test core flows and responsive layouts; document real iPhone/AirPrint checks still needed. Keep tests focused, not excessive.
- Work independently on clear requirements; report blockers and decisions. Do not make repo public or deploy personal artwork without owner approval. Commit coherent changes. Prioritize Christmas release over expansion.
