# HUD & UI Customization Guide (`docs/ui-customization-guide.md`)

Every video in `tech2mov` renders at a native **`270×480`** pixel grid (upscaled `4×` nearest-neighbor to `1080×1920`).  
Instead of hardcoding UI positions and boxes inside each project, you can switch visual themes, reposition any slot, or recolor callouts declaratively using **`core/engine/hudTheme.js`** and your project's **`project.json` `"ui"`** block.

---

## 1. Native `270×480` Safe Zones & Slot Map

```text
+----------------------------------+  y = 0
| [speedBadge]         [rightTag]  |  y = 4..20    (Top status strip)
|            [title]               |  y = 28..66   (Headline + accent rule + subtitle)
|----------------------------------|  y = 66..76   <-- safeZone.top
|  [L]                        [R]  |
|  [E]     3D CUTAWAY STAGE   [E]  |  y = 76..416  (Active stage + pointer callouts)
|  [D]      (unobstructed)    [D]  |  Left/Right edge meters sit in x=4..16 / 254..266
|  [G]                        [G]  |
|----------------------------------|  y = 416..422 <-- safeZone.bottom
|   [bottomBar / counter / rail]   |  y = 422..476 (Progress rail, tabs, or boost readout)
+----------------------------------+  y = 480
x=0                             x=270
```

- **Tip — Visual Safe-Zone Ruler**: Append **`?t=19.5&debugUi=1`** to `engine/index.html` (or run `preview_ui_presets.py --debug-ui`) to draw a magenta safe-zone rectangle and 40px vertical coordinate ruler directly over the frame!

---

## 2. Built-in UI Presets (`core/engine/hudTheme.js`)

| Preset | Visual Personality | Best For |
| :--- | :--- | :--- |
| **`minimal-kinetic`** *(default)* | Zero heavy boxes, floating kinetic titles + zone accent rule, colored elbow-leader pointers, vertical left/right edge-tick meters, slim bottom progress rail | Modern Shorts feed standout; puts maximum focus on 3D cutaway art |
| **`classic-boxed`** | Dark-navy bordered panels (`hudCanvas.js`, fully respects `ui.palette` overrides) + 5-tab progress bar | Classic retro 8-bit tactical/industrial HUD |
| **`blueprint-plate`** | Solid drafting top/bottom editorial bands separated from the 3D stage + drafting tags (`SEC A-A`, `FIG.01`) | Museum cutaway plate / technical manual feel |
| **`thermal-telemetry`** | Declarative dual live horizontal telemetry bars (`slots.bottomBar.left`/`right`, auto-falls back to `ms / totalLabel` when fields are absent) + ultra-minimal dot pointers | Thermal, hydraulic, or continuous-flow dual-metric comparisons |

### Compare All 4 Presets in One Shot (~3 seconds)
```bash
python3 scripts/preview_ui_presets.py --project examples/turbocharger --time 19.5
# Add --debug-ui to overlay safe-zone & Y-coordinate ruler:
python3 scripts/preview_ui_presets.py --project examples/turbocharger --time 33.2 --debug-ui
```
This outputs `episodes/ep01-<slug>/assets/preview/ui_presets_sheet.png` showing all 4 presets side-by-side at the exact same timestamp.

### Live Browser Query Overrides (Zero File Edits)
Open `engine/index.html` via any local server and test styles live in the URL:
- `?t=19.5&preset=minimal-kinetic`
- `?t=19.5&preset=blueprint-plate&debugUi=1`
- `?preview=1&preset=thermal-telemetry`

---

## 3. Declarative Customization via `project.json` (`"ui"` block)

Every override inside `project.json`'s `"ui"` object is deep-merged on top of the selected preset by `resolveHudConfig()`. Only include the keys you want to change:

```json
"ui": {
  "preset": "minimal-kinetic",
  "palette": {
    "accent": "#56ecff",
    "hot": "#ff8238",
    "cold": "#4beeff",
    "gold": "#ffd836",
    "arrow": "#ffd836",
    "scrimTop": true,
    "scrimBottom": true
  },
  "safeZone": {
    "left": 20,
    "right": 250,
    "top": 66,
    "bottom": 420
  },
  "slots": {
    "speedBadge": {
      "visible": true,
      "x": 7,
      "y": 9,
      "style": "bare",
      "showRightTag": true,
      "rightTagSlow": "150K RPM",
      "rightTagReal": "30FPS"
    },
    "title": {
      "x": 135,
      "y": 30,
      "style": "bare",
      "accentRule": true
    },
    "callouts": {
      "style": "elbow",
      "clampSafeZone": true,
      "anchorColors": {
        "TURBINE_WHEEL": "#ff8238",
        "COMPRESSOR_WHEEL": "#4beeff",
        "WASTEGATE": "#ff5c44"
      }
    },
    "bottomBar": {
      "visible": true,
      "x": 9,
      "y": 456,
      "style": "rail",
      "stageColors": ["#ff8238", "#ff8238", "#58b4ff", "#4beeff", "#ffd836"]
    },
    "counter": {
      "x": 135,
      "y": 436,
      "align": "center",
      "style": "bare",
      "scale": 2
    },
    "edgeMeters": {
      "visible": true,
      "ticks": 16,
      "yBottom": 324,
      "step": 10,
      "left":  { "label": "HOT", "x": 4,   "field": "hotHeat",  "minVal": 520, "maxVal": 950, "unit": "C", "decimals": 0 },
      "right": { "label": "BAR", "x": 266, "field": "boostBar", "minVal": 0.0, "maxVal": 1.8, "unit": "",  "decimals": 1 }
    }
  }
}
```

### Quick Style Swap Cheat Sheet
- **Move title lower or higher**: set `slots.title.y` (e.g. `26` -> `38`)
- **Hide side edge meters**: set `slots.edgeMeters.visible: false` and widen `safeZone.left: 8, safeZone.right: 262`
- **Switch callout shape**: set `slots.callouts.style` to `"boxed"` | `"elbow"` | `"minimal-dot"`
- **Switch bottom widget**: set `slots.bottomBar.style` to `"tabs"` | `"rail"` | `"band"` | `"dual-bar"`
- **Switch top status badge**: set `slots.speedBadge.style` to `"boxed"` | `"bare"` | `"pill"`
- **Configure dual telemetry bars (`thermal-telemetry`)**: set `slots.bottomBar.left` and `slots.bottomBar.right` (`{ label, field, minVal, maxVal, rawMin, rawMax, unit, decimals }`); if `mech` does not expose those numeric fields, `hudTheme.js` automatically falls back to the standard time/total bar instead of showing stale metrics.
- **Live runtime swap in JS/DevTools**: call `window.setUiConfig({ preset: 'blueprint-plate', slots: { title: { y: 32 } } })` followed by `window.renderAtTime(t)`.

---

## 4. Scaffolding a New Project with a Chosen UI Preset

Pass `--ui-preset` to `scripts/init_project.py`:

```bash
python3 scripts/init_project.py \
  --slug wankel-engine \
  --title "How Wankel Rotary Engines Work" \
  --mode topic \
  --taxonomy discrete-cycle \
  --ui-preset blueprint-plate \
  --cycle-ms 30 \
  --unit MS \
  --stages "INTAKE,COMPRESS,IGNITE,EXHAUST"
```

---

## 5. When to Write a Project-Local Custom HUD Module

Use `core/engine/hudTheme.js` for 90% of projects. Only create a project-local HUD module when a topic needs a **bespoke scientific instrument** such as:
- A live multi-channel oscilloscope / strip chart (`BeatChart`)
- Custom sectional schematic pictograms (`SectionPlate`)
- A dedicated dial/gauge geometry tied to domain physics

Even then, keep `core/engine/hudCanvas.js` as your 5×7 pure-ASCII bitmap text engine so pixel rendering stays crisp and zero-dependency.
