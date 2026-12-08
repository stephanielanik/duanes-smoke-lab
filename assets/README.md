# Branding assets

These approved PNGs are included in the offline app cache.

| File | Size | Use |
| --- | --- | --- |
| `logo.png` | 1254 × 1254 px | Transparent full-color master for the home screen and app header |
| `print-logo.png` | 1254 × 1254 px | Transparent circular artwork for recipe and cookbook printing |
| `icon-180.png` | 180 × 180 px | Opaque Apple touch icon |
| `icon-192.png` | 192 × 192 px | Opaque manifest icon |
| `icon-512.png` | 512 × 512 px | Opaque large manifest icon |

The app uses Charcoal `#292622`, Dark walnut `#402719`, Burnt orange
`#B95B24`, Golden amber `#D99B42`, Warm cream `#F5E6C9` and Parchment
`#FFF9EF`. Branding uses bold Georgia with serif fallbacks. Interface
text uses the system sans-serif stack. The print layout uses white paper
and the dedicated logo.

After replacing any shipped image, bump the service worker cache version in
`sw.js`. See the [branding and content handoff](../docs/CONTENT_HANDOFF.md#branding).
