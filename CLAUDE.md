# CLAUDE.md

- **One file.** The app stays a single self-contained `index.html` (styles, scripts and SheetJS inline). No build step, no second file, no network requests.
- **`calories.xlsx` is the only copy of personal data.** Every change goes through `commit()`: re-read the file, apply one change, write the backup, write the file. Never write from long-lived memory.
- Find columns by header name. Keep rows, columns and sheets the app does not own, and leave unreadable rows in place.
- Never let "missing" become "empty": if the file or a sheet disappears, or the file is damaged, refuse to save.
- Every text exists in both `T.en` and `T.th`. Values stored in the file (meal names, headers) stay in English.
- Macros are optional: blank means not known, never 0. A macro that cannot be read must not hide its row.
- `DISHES` holds estimates. Give every dish an honest source code (`d`, `u`, `e`); never mark a guess as a published figure.
- Show user text with `textContent`, never `innerHTML`.
- Run `npm test` after a change. Never commit `.xlsx` files.
