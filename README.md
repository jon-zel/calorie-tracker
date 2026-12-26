# Calorie Tracker

A small, free calorie diary that runs on your own computer. No account, no ads, no internet needed.
The whole app is one file, `index.html`. Your entries are saved in an Excel file, `calories.xlsx`, in a folder you choose.

## Use it

1. Save `index.html` on a computer and open it in **Chrome** or **Edge**, in a normal window (not private/incognito).
2. Make a new folder (for example `Calories` inside Documents), click **Choose folder** and pick it.
3. When the browser asks "Save changes to folder?", click **Save changes**. It may ask again on later visits.

What it does: log breakfast, lunch, dinner and snacks; compare the day with a daily target; add usual foods
with one click; copy a meal from the day before; show the last 7 days; log weight. English and Thai, light and dark.

Safari, Firefox and phones cannot save into a folder. There the diary stays inside the browser, and you download an Excel copy.

## The Excel file

| Sheet | Columns |
|---|---|
| Meals | ID, Date, Meal, Food, Calories, Added |
| Foods | Food, Calories, Pinned, Hidden |
| Settings | Setting, Value |
| Weight | Date, Weight (kg) |

You can edit it in Excel (close it there before saving in the app). Extra columns, rows and sheets are kept.
Cell colours and other styling may be lost when the app saves.
Before each save the previous version is copied to `calories.backup.xlsx`.

## Tests

```bash
npm install
npx playwright install chromium
npm test
```
