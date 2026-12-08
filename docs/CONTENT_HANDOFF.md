# Branding and content handoff

Paths below are relative to the repository root. This contract describes what the current app reads. The examples use paper swatches and reserved `example.invalid` URLs. They are schema illustrations only and belong in this document. Keep the bundled lists empty until the corresponding material is approved.

## Branding

The approved artwork is integrated. See the [branding asset inventory](../assets/README.md)
for exact PNG paths, pixel dimensions, placements, colors and typography. The artwork
includes the portrait and cattle brand. The layout uses the full-color master on
the home screen and in the header, and the dedicated circular logo on printed recipes
and collections. Keep these assets at their existing paths when updating the artwork.

## Recipes

Save a JSON object in `content/recipes.json` with `schemaVersion` set to the number `1` and a `recipes` array. Each visible entry needs a unique, stable `id` of 1–120 ASCII letters, digits, underscores or hyphens. Favorites use this ID, so keep it stable when revising a recipe. Each entry also needs a nonblank `title`, `reviewStatus` equal to `"reviewed"`, and a nonempty `sources` array. An optional catalog-level `reviewStatus` may describe the catalog for maintainers. The app uses individual recipe status to determine visibility.

All display fields below are strings. Omit optional fields when they do not apply. Use JSON `\n` escapes for newlines in ingredient lists and steps. Use consistent spelling and casing for `category` and `wood`, which are exact-match filters. Put the reviewed date in `reviewedAt` as `YYYY-MM-DD`. Each source is an object with an absolute HTTP or HTTPS `url` and an optional human-readable `label`. For each applicable parameter and storage statement, use wording supported by the cited review.

```json
{
  "schemaVersion": 1,
  "recipes": [
    {
      "id": "example-paper-swatches",
      "title": "Paper swatches",
      "category": "Layout example",
      "wood": "Sample A",
      "description": "Non-food example for the handoff.",
      "equipment": "Sample folder",
      "ingredients": "2 paper swatches\n1 sample folder",
      "steps": "Arrange swatches by color.\nRecord the preferred layout.",
      "notes": "Schema illustration only.",
      "reviewStatus": "reviewed",
      "reviewedAt": "2026-12-08",
      "sources": [
        { "url": "https://example.invalid/recipe-source", "label": "Example source" }
      ]
    }
  ]
}
```

The optional `parameters` and `storage` keys are omitted in this example because it contains no food directions.

## Wood pairings, safety guidance and equipment guides

Save all three lists together in `content/guides.json` with the numeric `schemaVersion` set to `1`. Use an empty array for any list still pending.

| Array | Entry fields |
| --- | --- |
| `woodPairings` | Required string `food` and `wood`. Optional string `note` for flavor context. Keep labels consistent so related entries group under the same filters. Entries render as soon as they have string labels, so add only approved pairings and keep notes to flavor. |
| `safety` | Required strings `title` and `body`, `reviewStatus: "reviewed"`, and a nonempty `sources` array. |
| `equipment` | Same fields as safety. Use the reviewed manufacturer guidance for the applicable equipment. |

For safety and equipment, use the same source objects as recipes. Write `body` as plain text with `\n` escapes for line breaks. Retain the supporting claims, dates and limitations in the research record per [food-safety policy](FOOD_SAFETY.md).

```json
{
  "schemaVersion": 1,
  "woodPairings": [
    {
      "food": "Paper swatches",
      "wood": "Sample A",
      "note": "Non-food example showing the filter fields."
    }
  ],
  "safety": [
    {
      "title": "Example safety heading",
      "body": "Placeholder showing the structure of a safety entry.",
      "reviewStatus": "reviewed",
      "sources": [
        { "url": "https://example.invalid/safety-source", "label": "Example safety source" }
      ]
    }
  ],
  "equipment": [
    {
      "title": "Example equipment heading",
      "body": "Placeholder showing the structure of an equipment entry.",
      "reviewStatus": "reviewed",
      "sources": [
        { "url": "https://example.invalid/equipment-manual", "label": "Example equipment manual" }
      ]
    }
  ]
}
```

## Integration check

After replacing an image or changing bundled JSON, bump the cache version in `sw.js` so existing installs receive the new files. The listed paths are already cached. Run the local server from the [README](../README.md), check recipe filters and source links, both wood filters, both guidance screens, and the icon in the header and print view. Check the Home Screen icon and offline content after an update on iPhone. Hosting and release remain subject to owner approval.
