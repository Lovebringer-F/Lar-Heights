# LAR - Heights

A system-agnostic **Foundry VTT (v12–v14)** module for automatic token elevations using native **Scene Regions**: create roofs, balconies, pass-under bridges, stairs, ramps, and ladders with flight-safe movement and **Levels** compatibility — built by **Lovebringer's Animated Realms**.

* **LAR Ecosystem Hub (Optional):** [LAR Hub](https://github.com/Lovebringer-F/Lar-hub)
* **Support & 4K Animated Battlemaps:** [Patreon — Lovebringer's Animated Realms](https://www.patreon.com/larbattlemaps)

---

## Features

* **Flat Elevation Zones:** Turn any Scene Region into an automatic roof, balcony, platform, or bridge with a target elevation.
* **Directional Stairs, Ramps & Ladders:** Smoothly interpolate token elevation along 8 directions (N, NE, E, SE, S, SW, W, NW) between a Bottom and Top elevation.
* **Pass-Under Bridges & Balconies:** Mark flat regions as passable underneath so lower tokens walk cleanly under bridges unless climbing via stairs, within the configurable auto-step threshold, or choosing to climb via an optional confirmation dialog.
* **Flight Protection:** Tokens using the Fly movement action or carrying a Flying status effect are never snapped down to region heights.
* **Levels-Aware Auto-Descent:** Intelligently detects underlying floors and returns tokens to the right elevation when stepping off elevated structures.
* **Optional Visual Outlines:** Automatically generates locked visual drawing overlays for regions (with configurable opacity, color matching, and player visibility).
* **Bilingual UI:** Full English and Russian localization.

---

## Installation

1. Open Foundry VTT → **Add-on Modules → Install Module**.
2. Paste the Manifest URL into the **Manifest URL** field at the bottom:
   ```text
   https://github.com/Lovebringer-F/lar-heights/releases/latest/download/module.json
   ```
3. Click **Install**, then enable **LAR - Heights** in your world's **Manage Modules** menu.

---

## Quick Usage

1. Draw a standard **Scene Region** on your map and open its configuration sheet.
2. In the **LAR - Heights** panel, choose **Flat** (roof/balcony/bridge) or **Gradient** (stairs/ramp/ladder).
3. Set the target elevations (and upward direction for stairs/ramps), toggle **Passable Underneath** for bridges if needed, and save.
4. Move tokens across the region — their elevation updates automatically.

---

## Privacy & Local Data

All region elevation settings are stored natively as flags inside your Foundry VTT scenes. This module makes zero external network requests and collects no telemetry or user data.

---

## Transparency: AI-Assisted Development

This module is designed, tested, and maintained by a solo creator (**Lovebringer's Animated Realms**) and was built with **significant AI assistance** for writing, structuring, and refactoring the code.

Everything in this repository is open for inspection — bug reports, suggestions, and pull requests are always welcome.

---

## Support & Feedback

* **Patreon (4K Animated Battlemaps & Module Support):** [https://www.patreon.com/larbattlemaps](https://www.patreon.com/larbattlemaps)
* **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/Lovebringer-F/lar-heights/issues)
