# Image Dimension & Distance Measurement Tool

A lightweight, standalone HTML5, CSS3, and Vanilla JavaScript web application that enables users to upload any image, calibrate real-world dimensions using a reference line (pixel-to-inch ratio), and measure any distance on the image with real-time dynamic feedback.

---

## ✨ Features

- **Multi-source Image Loading**:
  - File picker (`Upload New Image` button)
  - Drag and drop image files directly onto the workspace
  - Clipboard paste support (**Ctrl+V** / **⌘+V**)
  - Built-in **Sample Image** generator with known reference ruler & objects for instant testing.
- **Mobile & Touch Optimized**:
  - Fully mobile-responsive layout for smartphones, tablets, and desktop displays.
  - Supports both **two-tap** and **touch-and-drag** measurement drawing gestures with zero delay.
  - Dynamic **Mobile Bottom Bar** displaying real-time live measurement with an expandable slide-up **Bottom Sheet Drawer** for log history and calibration stats.
  - Floating precision loupe automatically floats 95px above the fingertip to ensure the contact point is never blocked by a finger.
  - Safe-area support for iOS notch / dynamic island (`env(safe-area-inset-*)`).
  - Native file picker opens device camera or photo library on mobile.
- **Reference Calibration (Pixel-to-Inch Ratio)**:
  - Draw a reference line across an object with a known physical dimension (e.g., ruler, credit card, coin).
  - Modal prompts for the actual distance in **inches**.
  - Calculates the exact `pixel-to-inch` scale: `Ratio = Pixels / Actual Inches`.
- **Live Real-time Measurement**:
  - **Dynamic Mouse Tracking**: After clicking the first point, the distance to the mouse cursor updates in real time.
  - Floating pill badge near the mouse cursor shows live inches and pixels.
  - Large live readout on the sidebar displays length, pixels, and angle in degrees.
  - Precision circular loupe / magnifier follows the cursor and displays the live drawing line and "T" end caps at 3× magnification for pixel-perfect endpoint selection.
- **Persistent Measurements & Annotation**:
  - Clean "T" shaped perpendicular end caps (no circular dots) so small distance lines remain crisp and never overlap into a blob.
  - Clear high-contrast text badges: placed just below the measurement line with automatic collision avoidance so badges never cover the line or adjacent badges.
  - Sidebar log of all measurements with individual delete controls.
  - **Undo** (`Ctrl+Z` / `⌘+Z`) and **Clear All** options.
  - **Recalibrate**: Easily redraw the calibration line at any time.
  - **Save / Export**: Download the high-resolution image with all measurement lines, labels, and calibrated scale legend intact.

---

## 🚀 How to Run

1. Simply double-click `index.html` to open it directly in any modern web browser (Chrome, Firefox, Safari, Edge).
2. Or serve it with any local static HTTP server:
   ```bash
   # Using Python 3:
   python3 -m http.server 8000
   ```
   Then open `http://localhost:8000` in your browser.

---

## 📖 Step-by-Step Usage

1. **Step 1: Upload or Load Image**
   - Click "Select Image", drag an image into the area, or click "Sample Image".
2. **Step 2: Calibrate Scale**
   - Click the start point of a known reference (e.g. 0 on a ruler).
   - Move your cursor to the second point (e.g. 1 inch or 6 inches) and click.
   - Enter the known real-world distance in inches into the modal and hit **Enter**.
3. **Step 3: Measure Any Feature**
   - Click on the starting point of any object or gap.
   - As you move the mouse pointer, observe the live length in inches updating on screen.
   - Click the second point to pin the measurement.
   - Repeat for as many measurements as you need!
