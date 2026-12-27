# Calorie Tracker

A small, free calorie diary that runs on your own computer. No account, no ads, no internet needed.
The whole app is one file, `index.html`. Your entries are saved in an Excel file, `calories.xlsx`, in a folder you choose.

## Use it

1. Save `index.html` on a computer and open it in **Chrome** or **Edge**, in a normal window (not private/incognito).
2. Make a new folder (for example `Calories` inside Documents), click **Choose folder** and pick it.
3. When the browser asks "Save changes to folder?", click **Save changes**. It may ask again on later visits.

What it does: log breakfast, lunch, dinner and snacks; compare the day with a daily target; add usual foods
with one click; look up a dish in a built-in list; track protein, carbs and fat; copy a meal from the day before; show the last 7 days; log weight. English and Thai, light and dark.

Safari, Firefox and phones cannot save into a folder. There the diary stays inside the browser, and you download an Excel copy.

## The built-in dish list

Type a dish in Thai or English ("ผัดกะเพราไก่", "pad kra pao gai") and the app fills in calories, protein, carbs and fat for one serving.
Choose a portion, or change any number. The list has 126 common dishes, drinks and fruits, and works without internet.

**All values are estimates.** The app shows where each one comes from:

- **Thai Department of Health** (26): from its [2008 study of one-dish meals](https://nutrition2.anamai.moph.go.th/web-upload/6x22caac0452648c8dd1f534819ba2f16c/m_document/32006/14552/file_download/b1e88d991fb8a07533dfcbe1467774a6.pdf) and, for clear noodle soup and catfish larb, a 2024 leaflet. They were copied from search extracts, not checked against the PDFs.
- **USDA** (11): plain foods such as rice, egg and fruit, as quoted by nutrition sites.
- **Rough estimate** (89): based on a similar dish, usual ingredients or other websites. Not measured.

A dish that is not in the list is remembered after you log it once.

## The Excel file

Empty protein, carbs or fat means "not known", not zero. Files from the first version still work; the new columns are added on the next save.


| Sheet | Columns |
|---|---|
| Meals | ID, Date, Meal, Food, Calories, Added, Protein (g), Carbs (g), Fat (g) |
| Foods | Food, Calories, Pinned, Hidden, Protein (g), Carbs (g), Fat (g) |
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
