# XPath Highlighter (Chrome Extension)

Automatically highlights DOM elements matching configured **XPath** selectors when pages load. Configure per-domain or global rules, colors, and optional dynamic observation.

## Install (Unpacked)
1. `git clone https://github.com/mxracer888/xpath-highlighter.git`
2. Open **chrome://extensions**
3. Enable **Developer mode**
4. Click **Load unpacked** and select the project folder
5. Open the **Options** page to add rules

## Rule Format
Each Rule:
- `pattern`: URL scope (`<all_urls>`, glob like `*://*.example.com/*`, or a domain/regex depending on `matchType`)
- `matchType`: `glob` | `domain` | `regex`
- `observe`: `true` to keep highlighting as SPA/AJAX content loads
- `xpaths`: array of `{ expr, color, style }` where style is `outline` or `boxShadow`

Example:
```json
{
  "pattern": "*://*.example.com/*",
  "matchType": "glob",
  "observe": true,
  "xpaths": [
    { "expr": "//button[@id='buy']", "color": "#ff3366", "style": "outline" },
    { "expr": "//*[@data-qa='price']", "color": "#00cc88", "style": "boxShadow" }
  ]
}
