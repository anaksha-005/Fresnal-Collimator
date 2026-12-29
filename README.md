# Fresnal Collimator

A coastal lighthouse optical puzzle game built with vanilla HTML, CSS, and modular JavaScript (2D Canvas).

## Launch Instructions

Because the game uses ES modules (`<script type="module">`), serve the folder over a local web server rather than opening `index.html` directly via `file://`:

```bash
python -m http.server 8080
```

Then open **http://localhost:8080** in your browser.

## Controls

- **Click / Drag**: Select and rotate the Lighthouse beacon, Fresnel collimator prisms, or brass mirrors.
- **Scroll Wheel**: Fine-tune the hovered or selected component (`±3°`).
- **Q / E**: Rotate the selected component (`-15°` / `+15°`).
- **Arrow Keys / A / D**: Fine-tune the selected component (`±2°`).
- **R**: Restart the current cove.
- **Esc**: Pause / Resume.
- **M**: Toggle sound on/off.

## Gameplay

- **Level 1 (`First Bearing`)**: Guided 4-step tutorial introducing beacon rays, two-node prism collimation, signal buoys, and target aperture alignment (`≥ 85%`).
- **Level 2 (`Sea Stack Strait`)**: Features a rotating lighthouse spotlight cone, time-based moving sea-fog refraction bands, a countdown watch timer, and a multi-bounce optical path.
