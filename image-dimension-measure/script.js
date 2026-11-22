/**
 * Image Dimension & Distance Measurement Tool
 * Pure Vanilla JavaScript
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---x
  const fileInput = document.getElementById('fileInput');
  const loadSampleBtn = document.getElementById('loadSampleBtn');
  const loadSampleBtnDropzone = document.getElementById('loadSampleBtnDropzone');
  const browseBtn = document.getElementById('browseBtn');
  const dropzone = document.getElementById('dropzone');
  const viewportWrapper = document.getElementById('viewportWrapper');
  const canvasContainer = document.getElementById('canvasContainer');
  const mainCanvas = document.getElementById('mainCanvas');
  const ctx = mainCanvas.getContext('2d');

  // Toolbar & Steps
  const stepUpload = document.getElementById('stepUpload');
  const stepCalibrate = document.getElementById('stepCalibrate');
  const stepMeasure = document.getElementById('stepMeasure');
  const toggleLoupeBtn = document.getElementById('toggleLoupeBtn');
  const recalibrateBtn = document.getElementById('recalibrateBtn');
  const undoBtn = document.getElementById('undoBtn');
  const clearMeasurementsBtn = document.getElementById('clearMeasurementsBtn');
  const exportImageBtn = document.getElementById('exportImageBtn');

  // Status & Readouts
  const statusBanner = document.getElementById('statusBanner');
  const statusMessage = document.getElementById('statusMessage');
  const scaleChip = document.getElementById('scaleChip');
  const scaleValue = document.getElementById('scaleValue');
  const modeBadge = document.getElementById('modeBadge');
  const liveInchReadout = document.getElementById('liveInchReadout');
  const livePxReadout = document.getElementById('livePxReadout');
  const liveAngleReadout = document.getElementById('liveAngleReadout');
  const unitLabel = document.getElementById('unitLabel');
  const interactiveInstruction = document.getElementById('interactiveInstruction');

  // Calibration Panel
  const calRatio = document.getElementById('calRatio');
  const calRefLength = document.getElementById('calRefLength');
  const calPixelLength = document.getElementById('calPixelLength');

  // History & Floating pill
  const cursorPill = document.getElementById('cursorPill');
  const pillDistance = document.getElementById('pillDistance');
  const pillPixels = document.getElementById('pillPixels');
  const measurementsList = document.getElementById('measurementsList');
  const measurementCount = document.getElementById('measurementCount');
  const clearLogBtn = document.getElementById('clearLogBtn');

  // Precision Loupe
  const loupe = document.getElementById('loupe');
  const loupeCanvas = document.getElementById('loupeCanvas');
  const loupeCtx = loupeCanvas.getContext('2d');

  // Calibration Modal
  const calibrationModal = document.getElementById('calibrationModal');
  const modalPixelSpan = document.getElementById('modalPixelSpan');
  const referenceDistanceInput = document.getElementById('referenceDistanceInput');
  const cancelCalibrationBtn = document.getElementById('cancelCalibrationBtn');
  const saveCalibrationBtn = document.getElementById('saveCalibrationBtn');

  // Mobile Drawer & Bottom Bar Elements
  const mobileBottomBar = document.getElementById('mobileBottomBar');
  const mobileLiveInch = document.getElementById('mobileLiveInch');
  const mobileLiveSub = document.getElementById('mobileLiveSub');
  const mobileDrawerBtn = document.getElementById('mobileDrawerBtn');
  const mobileBadgeCount = document.getElementById('mobileBadgeCount');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const sidebar = document.getElementById('sidebar');
  const sidebarBackdrop = document.getElementById('sidebarBackdrop');

  // --- App State ---
  let image = null;
  let mode = 'idle'; // 'idle' | 'calibrate' | 'measure'
  let pixelsPerInch = null;
  let calibrationLine = null; // { x1, y1, x2, y2, lengthPx, lengthInches }
  let tempCalibrationLine = null;
  let measurements = []; // Array of { id, x1, y1, x2, y2, lengthPx, lengthInches, angle, color }
  
  let activePoint = null; // First click/touch point { x, y }
  let currentMouse = null; // Current pointer position on image { x, y, clientX, clientY }
  let isMouseOverCanvas = false;
  let loupeEnabled = true;
  let isLastPointerTouch = false;
  let pointerDownStart = null; // { x, y, clientX, clientY, time }
  let hasJustSetFirstPoint = false;

  const COLORS = [
    '#3b82f6', '#ec4899', '#8b5cf6', '#10b981', 
    '#f59e0b', '#06b6d4', '#f97316', '#a855f7'
  ];

  // Helper to sync live measurements with mobile bottom bar
  function updateMobileReadout(inchText, subText) {
    if (mobileLiveInch) mobileLiveInch.textContent = inchText;
    if (mobileLiveSub) mobileLiveSub.textContent = subText;
  }

  // --- Workflow State Machine ---
  function setMode(newMode) {
    mode = newMode;
    activePoint = null;
    hidePill();

    // Reset step styles
    stepUpload.className = 'step-badge';
    stepCalibrate.className = 'step-badge';
    stepMeasure.className = 'step-badge';

    if (mode === 'idle') {
      stepUpload.classList.add('active');
      modeBadge.textContent = 'Idle';
      modeBadge.className = 'badge';
      statusMessage.textContent = 'Please upload an image to begin.';
      interactiveInstruction.textContent = 'Select or drop an image into the workspace.';
      recalibrateBtn.disabled = true;
      undoBtn.disabled = true;
      clearMeasurementsBtn.disabled = true;
      exportImageBtn.disabled = true;
      scaleChip.style.display = 'none';
      updateMobileReadout('-- in', 'Upload an image');
    } else if (mode === 'calibrate') {
      stepUpload.classList.add('completed');
      stepCalibrate.classList.add('active');
      modeBadge.textContent = 'Calibrating';
      modeBadge.className = 'badge badge-cal';
      unitLabel.textContent = 'pixels';
      statusMessage.textContent = 'Step 1: Click or tap the FIRST point of a known reference length (e.g. ruler, card).';
      interactiveInstruction.textContent = 'Click or tap first point, then second point of a known reference object.';
      recalibrateBtn.disabled = true;
      exportImageBtn.disabled = false;
      updateMobileReadout('0.0 px', 'Set reference line');
      const mobileTag = document.querySelector('.mobile-live-tag');
      if (mobileTag) {
        mobileTag.textContent = 'CAL';
        mobileTag.classList.add('cal-mode');
      }
    } else if (mode === 'measure') {
      stepUpload.classList.add('completed');
      stepCalibrate.classList.add('completed');
      stepMeasure.classList.add('active');
      modeBadge.textContent = 'Measuring';
      modeBadge.className = 'badge badge-measure';
      unitLabel.textContent = 'inches';
      statusMessage.textContent = 'Click or tap any point to start measuring. Live distance follows your cursor/finger.';
      interactiveInstruction.textContent = 'Click/tap point 1, move to see live distance, then tap point 2 to pin measurement.';
      recalibrateBtn.disabled = false;
      undoBtn.disabled = measurements.length === 0;
      clearMeasurementsBtn.disabled = measurements.length === 0;
      clearLogBtn.disabled = measurements.length === 0;
      exportImageBtn.disabled = false;
      updateMobileReadout('0.00 in', 'Ready to measure');
      const mobileTag = document.querySelector('.mobile-live-tag');
      if (mobileTag) {
        mobileTag.textContent = 'LIVE';
        mobileTag.classList.remove('cal-mode');
      }
    }

    renderCanvas();
  }

  // --- Image Loading ---
  function loadImageFromFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, WEBP, etc.)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        setupImage(img);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function setupImage(img) {
    image = img;
    mainCanvas.width = img.naturalWidth || img.width;
    mainCanvas.height = img.naturalHeight || img.height;

    dropzone.style.display = 'none';
    canvasContainer.style.display = 'inline-block';

    measurements = [];
    calibrationLine = null;
    pixelsPerInch = null;
    updateMeasurementsList();
    updateCalibrationDisplay();

    setMode('calibrate');
  }

  // Generate a high-resolution sample image with known reference items
  function generateSampleImage() {
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 1200;
    sampleCanvas.height = 800;
    const sCtx = sampleCanvas.getContext('2d');

    // Background cutting mat / blueprint style
    sCtx.fillStyle = '#1e293b';
    sCtx.fillRect(0, 0, 1200, 800);

    // Grid lines (100px grid)
    sCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    sCtx.lineWidth = 1;
    for (let x = 0; x <= 1200; x += 50) {
      sCtx.beginPath();
      sCtx.moveTo(x, 0);
      sCtx.lineTo(x, 800);
      sCtx.stroke();
    }
    for (let y = 0; y <= 800; y += 50) {
      sCtx.beginPath();
      sCtx.moveTo(0, y);
      sCtx.lineTo(1200, y);
      sCtx.stroke();
    }

    // Title banner on sample image
    sCtx.fillStyle = '#f8fafc';
    sCtx.font = 'bold 24px Inter, sans-serif';
    sCtx.fillText('Interactive Calibration & Measurement Demo Sample', 60, 70);
    sCtx.font = '16px Inter, sans-serif';
    sCtx.fillStyle = '#94a3b8';
    sCtx.fillText('Standard 12-inch Engineer Ruler & Geometric Test Objects (100 px = 1.0 inch)', 60, 100);

    // Draw realistic 6-inch ruler (100px per inch)
    const rulerX = 100;
    const rulerY = 160;
    const rulerWidth = 600; // 6 inches
    const rulerHeight = 110;

    // Ruler body (Wood / Steel look)
    const woodGrad = sCtx.createLinearGradient(rulerX, rulerY, rulerX, rulerY + rulerHeight);
    woodGrad.addColorStop(0, '#e2e8f0');
    woodGrad.addColorStop(1, '#cbd5e1');
    sCtx.fillStyle = woodGrad;
    sCtx.fillRect(rulerX, rulerY, rulerWidth, rulerHeight);
    sCtx.strokeStyle = '#475569';
    sCtx.lineWidth = 3;
    sCtx.strokeRect(rulerX, rulerY, rulerWidth, rulerHeight);

    // Ruler markings (each inch = 100px)
    sCtx.fillStyle = '#0f172a';
    sCtx.strokeStyle = '#0f172a';
    sCtx.lineWidth = 2;
    for (let i = 0; i <= 6; i++) {
      const curX = rulerX + i * 100;
      // Inch mark
      sCtx.beginPath();
      sCtx.moveTo(curX, rulerY);
      sCtx.lineTo(curX, rulerY + 45);
      sCtx.stroke();

      sCtx.font = 'bold 18px "JetBrains Mono", monospace';
      sCtx.fillText(`${i}"`, curX + 4, rulerY + 68);

      if (i < 6) {
        // Half inch
        sCtx.beginPath();
        sCtx.moveTo(curX + 50, rulerY);
        sCtx.lineTo(curX + 50, rulerY + 30);
        sCtx.stroke();
        // Quarter inches
        sCtx.beginPath();
        sCtx.moveTo(curX + 25, rulerY);
        sCtx.lineTo(curX + 25, rulerY + 18);
        sCtx.moveTo(curX + 75, rulerY);
        sCtx.lineTo(curX + 75, rulerY + 18);
        sCtx.stroke();
      }
    }

    // Ruler label
    sCtx.font = 'bold 14px Inter, sans-serif';
    sCtx.fillStyle = '#334155';
    sCtx.fillText('★ 6-INCH REFERENCE RULER (Use this to calibrate scale: 1" = 100px) ★', rulerX + 20, rulerY + 95);

    // Object 1: Standard Credit Card (3.37" × 2.125" -> 337px × 212.5px)
    const cardX = 100;
    const cardY = 340;
    const cardW = 337;
    const cardH = 212.5;

    sCtx.save();
    sCtx.shadowColor = 'rgba(0,0,0,0.5)';
    sCtx.shadowBlur = 15;
    sCtx.shadowOffsetY = 6;

    const cardGrad = sCtx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    cardGrad.addColorStop(0, '#2563eb');
    cardGrad.addColorStop(1, '#9333ea');
    sCtx.fillStyle = cardGrad;
    sCtx.beginPath();
    sCtx.roundRect(cardX, cardY, cardW, cardH, 14);
    sCtx.fill();
    sCtx.restore();

    // Card chip & text
    sCtx.fillStyle = '#fbbf24';
    sCtx.fillRect(cardX + 40, cardY + 50, 48, 36);
    sCtx.fillStyle = '#ffffff';
    sCtx.font = 'bold 18px "JetBrains Mono", monospace';
    sCtx.fillText('•••• •••• •••• 4242', cardX + 40, cardY + 130);
    sCtx.font = '13px Inter, sans-serif';
    sCtx.fillText('Standard Card (3.37" × 2.13")', cardX + 40, cardY + 175);

    // Object 2: Smartphone Screen (2.8" × 5.8" -> 280px × 580px)
    const phoneX = 520;
    const phoneY = 320;
    const phoneW = 220;
    const phoneH = 420;

    sCtx.save();
    sCtx.shadowColor = 'rgba(0,0,0,0.5)';
    sCtx.shadowBlur = 20;
    sCtx.fillStyle = '#0f172a';
    sCtx.beginPath();
    sCtx.roundRect(phoneX, phoneY, phoneW, phoneH, 24);
    sCtx.fill();
    sCtx.strokeStyle = '#64748b';
    sCtx.lineWidth = 4;
    sCtx.stroke();

    // Phone screen
    const screenGrad = sCtx.createLinearGradient(phoneX, phoneY, phoneX, phoneY + phoneH);
    screenGrad.addColorStop(0, '#06b6d4');
    screenGrad.addColorStop(1, '#3b82f6');
    sCtx.fillStyle = screenGrad;
    sCtx.beginPath();
    sCtx.roundRect(phoneX + 12, phoneY + 16, phoneW - 24, phoneH - 32, 16);
    sCtx.fill();
    sCtx.restore();

    sCtx.fillStyle = '#ffffff';
    sCtx.font = 'bold 16px Inter, sans-serif';
    sCtx.fillText('Mobile Device', phoneX + 35, phoneY + 160);
    sCtx.font = '13px Inter, sans-serif';
    sCtx.fillText('Test width: 2.20"', phoneX + 35, phoneY + 190);
    sCtx.fillText('Test height: 4.20"', phoneX + 35, phoneY + 215);

    // Object 3: Circular Coin / Gear (diameter = 1.5" -> 150px)
    const coinX = 890;
    const coinY = 250;
    const coinRadius = 75; // 150px diameter = 1.5 in
    sCtx.save();
    sCtx.shadowColor = 'rgba(0,0,0,0.4)';
    sCtx.shadowBlur = 15;
    const goldGrad = sCtx.createRadialGradient(coinX - 20, coinY - 20, 10, coinX, coinY, coinRadius);
    goldGrad.addColorStop(0, '#fef08a');
    goldGrad.addColorStop(0.7, '#eab308');
    goldGrad.addColorStop(1, '#a16207');
    sCtx.fillStyle = goldGrad;
    sCtx.beginPath();
    sCtx.arc(coinX, coinY, coinRadius, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.strokeStyle = '#ca8a04';
    sCtx.lineWidth = 4;
    sCtx.stroke();
    sCtx.restore();

    sCtx.fillStyle = '#78350f';
    sCtx.font = 'bold 14px Inter, sans-serif';
    sCtx.textAlign = 'center';
    sCtx.fillText('Gold Medal', coinX, coinY - 10);
    sCtx.fillText('⌀ 1.50 inch', coinX, coinY + 15);
    sCtx.textAlign = 'left';

    // Object 4: Triangle Mechanical Bracket
    const tX = 820;
    const tY = 460;
    sCtx.save();
    sCtx.beginPath();
    sCtx.moveTo(tX, tY + 240);
    sCtx.lineTo(tX + 300, tY + 240);
    sCtx.lineTo(tX, tY);
    sCtx.closePath();
    sCtx.fillStyle = '#475569';
    sCtx.fill();
    sCtx.strokeStyle = '#94a3b8';
    sCtx.lineWidth = 4;
    sCtx.stroke();

    // Center hole
    sCtx.beginPath();
    sCtx.arc(tX + 80, tY + 170, 35, 0, Math.PI * 2);
    sCtx.fillStyle = '#1e293b';
    sCtx.fill();
    sCtx.stroke();
    sCtx.restore();

    sCtx.fillStyle = '#f1f5f9';
    sCtx.font = '13px Inter, sans-serif';
    sCtx.fillText('Bracket (3.0" base × 2.4" height)', tX + 30, tY + 265);

    const img = new Image();
    img.onload = () => setupImage(img);
    img.src = sampleCanvas.toDataURL('image/png');
  }

  // --- Coordinate Transformation ---
  function getCanvasCoordinates(e) {
    const rect = mainCanvas.getBoundingClientRect();
    const scaleX = mainCanvas.width / rect.width;
    const scaleY = mainCanvas.height / rect.height;

    let x = (e.clientX - rect.left) * scaleX;
    let y = (e.clientY - rect.top) * scaleY;

    // Clamp coordinates to image boundaries
    x = Math.max(0, Math.min(mainCanvas.width, x));
    y = Math.max(0, Math.min(mainCanvas.height, y));

    return {
      x,
      y,
      clientX: e.clientX,
      clientY: e.clientY
    };
  }

  // Calculate distance & angle between two points
  function calculateMetrics(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lengthPx = Math.hypot(dx, dy);
    const angleRad = Math.atan2(dy, dx);
    const angleDeg = (angleRad * 180 / Math.PI + 360) % 360;
    const lengthInches = pixelsPerInch ? (lengthPx / pixelsPerInch) : null;

    return { dx, dy, lengthPx, lengthInches, angleDeg };
  }

  // --- Rendering ---
  function renderCanvas() {
    if (!image) return;

    // 1. Draw base image
    ctx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
    ctx.drawImage(image, 0, 0, mainCanvas.width, mainCanvas.height);

    // Track placed badge boundaries to prevent badges from overlapping each other
    const placedBadgeBoxes = [];

    // 2. Draw saved calibration line (if any)
    if (calibrationLine) {
      drawMeasurementLine(
        calibrationLine.x1, calibrationLine.y1,
        calibrationLine.x2, calibrationLine.y2,
        `Ref: ${calibrationLine.lengthInches.toFixed(2)} in (${calibrationLine.lengthPx.toFixed(0)} px)`,
        '#06b6d4',
        true,
        false,
        placedBadgeBoxes
      );
    }

    // 3. Draw all saved measurements
    measurements.forEach((m, idx) => {
      const label = `${m.lengthInches.toFixed(2)} in`;
      drawMeasurementLine(
        m.x1, m.y1, m.x2, m.y2,
        `#${idx + 1}: ${label}`,
        m.color || '#ec4899',
        false,
        false,
        placedBadgeBoxes
      );
    });

    // 4. Draw active in-progress line (from clicked point to mouse pointer)
    if (activePoint && currentMouse) {
      const strokeColor = (mode === 'calibrate') ? '#06b6d4' : '#ec4899';

      // NOTE: Text is intentionally null here. The permanent measurement badge on the line
      // must ONLY appear AFTER clicking the second point. While moving the mouse pointer,
      // the live measurement is displayed exclusively at the mouse pointer (cursor pill).
      drawMeasurementLine(
        activePoint.x, activePoint.y,
        currentMouse.x, currentMouse.y,
        null,
        strokeColor,
        mode === 'calibrate',
        true, // active / in-progress flag
        placedBadgeBoxes
      );
    }

    // 5. Update Loupe from mainCanvas so it displays the live drawing line in real-time
    if (currentMouse && isMouseOverCanvas && loupeEnabled) {
      updateLoupe(currentMouse, isLastPointerTouch);
    }
  }

  // Helper to draw clean styled measurement lines with "T" end caps and shadow
  function drawMeasurementLine(x1, y1, x2, y2, text, color, isCalibration = false, isActive = false, placedBadgeBoxes = []) {
    ctx.save();

    // Scale-aware stroke width
    const baseScale = Math.max(1, Math.min(mainCanvas.width, mainCanvas.height) / 800);
    const lineWidth = (isActive ? 2.5 : 2.5) * baseScale;
    const fontSize = Math.max(12, Math.round(14 * baseScale));

    // Outer shadow / glow for contrast over any background
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 6 * baseScale;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;

    // Calculate perpendicular unit vector for "T" end caps
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);

    let ux = 0;
    let uy = 1;
    if (len > 0) {
      ux = -dy / len;
      uy = dx / len;
    }

    const tickLength = 8 * baseScale;

    // Draw Start "T" end cap at (x1, y1)
    ctx.beginPath();
    ctx.moveTo(x1 - ux * tickLength, y1 - uy * tickLength);
    ctx.lineTo(x1 + ux * tickLength, y1 + uy * tickLength);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // Draw End "T" end cap at (x2, y2)
    ctx.beginPath();
    ctx.moveTo(x2 - ux * tickLength, y2 - uy * tickLength);
    ctx.lineTo(x2 + ux * tickLength, y2 + uy * tickLength);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    // Draw Main measurement line between (x1, y1) and (x2, y2)
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (isCalibration || isActive) {
      ctx.setLineDash([7 * baseScale, 5 * baseScale]);
    }
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash

    // Text Badge / Pill - placed JUST BELOW the measurement line
    if (text && !isActive) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);

      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
      const textMetrics = ctx.measureText(text);
      const paddingX = 9 * baseScale;
      const paddingY = 5 * baseScale;
      const badgeW = textMetrics.width + paddingX * 2;
      const badgeH = fontSize + paddingY * 2;

      const xm = (x1 + x2) / 2;
      const ym = (y1 + y2) / 2;
      const gap = 8 * baseScale;

      let badgeX = xm;
      let badgeY = ym;

      // Position badge JUST BELOW the measurement line
      if (Math.abs(dx) < 6 * baseScale) {
        // Vertical or near-vertical line: position just below the bottom end of the line
        badgeX = xm;
        badgeY = Math.max(y1, y2) + gap + badgeH / 2;
        if (badgeY + badgeH / 2 > mainCanvas.height - 8) {
          badgeY = Math.min(y1, y2) - gap - badgeH / 2;
        }
      } else if (len > 0) {
        // Horizontal or angled line: perpendicular normal pointing downwards (ny > 0)
        let nx = -dy / len;
        let ny = dx / len;
        if (ny < 0) {
          nx = -nx;
          ny = -ny;
        }

        const rectNormalExtent = Math.abs(nx) * (badgeW / 2) + Math.abs(ny) * (badgeH / 2);
        badgeX = xm + nx * (gap + rectNormalExtent);
        badgeY = ym + ny * (gap + rectNormalExtent);

        // If placed too close to bottom canvas boundary, place above line
        if (badgeY + badgeH / 2 > mainCanvas.height - 8) {
          badgeX = xm - nx * (gap + rectNormalExtent);
          badgeY = ym - ny * (gap + rectNormalExtent);
        }
      }

      // Clamp within canvas boundaries
      badgeX = Math.max(badgeW / 2 + 8, Math.min(mainCanvas.width - badgeW / 2 - 8, badgeX));
      badgeY = Math.max(badgeH / 2 + 8, Math.min(mainCanvas.height - badgeH / 2 - 8, badgeY));

      // Collision avoidance: prevent badge from covering previous badges
      if (placedBadgeBoxes) {
        const box = {
          x: badgeX - badgeW / 2,
          y: badgeY - badgeH / 2,
          w: badgeW,
          h: badgeH
        };

        const overlaps = (b1, b2) => {
          const pad = 3 * baseScale;
          return !(
            b1.x + b1.w + pad <= b2.x ||
            b1.x >= b2.x + b2.w + pad ||
            b1.y + b1.h + pad <= b2.y ||
            b1.y >= b2.y + b2.h + pad
          );
        };

        let attempts = 0;
        while (placedBadgeBoxes.some(prevBox => overlaps(box, prevBox)) && attempts < 8) {
          box.y += (badgeH + 4 * baseScale);
          attempts++;
        }

        // Keep inside canvas if nudged downward
        if (box.y + box.h > mainCanvas.height - 8) {
          box.y = Math.max(8, ym - gap - badgeH);
        }

        badgeX = box.x + badgeW / 2;
        badgeY = box.y + badgeH / 2;
        placedBadgeBoxes.push(box);
      }

      // Badge Background
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 8 * baseScale;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 6 * baseScale);
      ctx.fill();

      // Badge Border
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5 * baseScale;
      ctx.stroke();

      // Badge Text
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, badgeX, badgeY + 1 * baseScale);
    }

    ctx.restore();
  }

  // --- Precision Loupe Magnifier ---
  function updateLoupe(coords, isTouch = false) {
    if (!image || !coords || !loupeEnabled) {
      loupe.style.display = 'none';
      return;
    }

    loupe.style.display = 'block';
    
    // Position loupe relative to canvas container
    const containerRect = canvasContainer.getBoundingClientRect();
    const relX = coords.clientX - containerRect.left;
    const relY = coords.clientY - containerRect.top;

    loupe.style.left = `${relX}px`;
    loupe.style.top = `${relY}px`;

    // On mobile touch, user's finger is right at relX, relY.
    // Position loupe 95px above contact point so the user has full, unobstructed view of the crosshairs!
    if (isTouch) {
      if (relY < 120) {
        loupe.style.transform = 'translate(-50%, 35px)';
      } else {
        loupe.style.transform = 'translate(-50%, -95px)';
      }
    } else {
      // Desktop mouse pointer
      if (relY < 150) {
        loupe.style.transform = 'translate(-50%, 30px)';
      } else {
        loupe.style.transform = 'translate(-50%, -140px)';
      }
    }

    // Render zoomed view
    const zoom = 3;
    const lW = loupeCanvas.width;
    const lH = loupeCanvas.height;
    const sW = lW / zoom;
    const sH = lH / zoom;
    const sx = Math.max(0, Math.min(mainCanvas.width - sW, coords.x - sW / 2));
    const sy = Math.max(0, Math.min(mainCanvas.height - sH, coords.y - sH / 2));

    loupeCtx.clearRect(0, 0, lW, lH);
    loupeCtx.imageSmoothingEnabled = false;
    // Draw from mainCanvas so the magnified view displays the live drawing line and "T" end caps
    loupeCtx.drawImage(mainCanvas, sx, sy, sW, sH, 0, 0, lW, lH);
  }

  function hideLoupe() {
    loupe.style.display = 'none';
  }

  // --- Floating Cursor Pill ---
  function updatePill(e, metrics) {
    if (!e) return;
    cursorPill.style.display = 'block';
    const isTouch = isLastPointerTouch;
    if (isTouch) {
      const topOffset = (e.clientY < 80) ? 25 : -50;
      cursorPill.style.left = `${Math.min(window.innerWidth - 140, Math.max(10, e.clientX))}px`;
      cursorPill.style.top = `${e.clientY + topOffset}px`;
    } else {
      cursorPill.style.left = `${e.clientX}px`;
      cursorPill.style.top = `${e.clientY}px`;
    }

    if (mode === 'calibrate') {
      cursorPill.classList.add('calibration-mode');
      pillDistance.textContent = `${metrics.lengthPx.toFixed(1)} px`;
      pillPixels.textContent = 'Reference Line';
    } else {
      cursorPill.classList.remove('calibration-mode');
      if (pixelsPerInch) {
        pillDistance.textContent = `${metrics.lengthInches.toFixed(2)} in`;
        pillPixels.textContent = `${metrics.lengthPx.toFixed(1)} px • ${metrics.angleDeg.toFixed(0)}°`;
      } else {
        pillDistance.textContent = `${metrics.lengthPx.toFixed(1)} px`;
        pillPixels.textContent = `${metrics.angleDeg.toFixed(0)}°`;
      }
    }
  }

  function hidePill() {
    cursorPill.style.display = 'none';
  }

  // Helper to commit and record a measurement line
  function finishMeasurementLine(p1, p2, e) {
    const metrics = calculateMetrics(p1, p2);

    // Discard accidental clicks / 0 length clicks
    if (metrics.lengthPx < 3) {
      activePoint = null;
      hidePill();
      hideLoupe();
      renderCanvas();
      return;
    }

    if (mode === 'calibrate') {
      tempCalibrationLine = {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        lengthPx: metrics.lengthPx
      };

      activePoint = null;
      hidePill();
      hideLoupe();
      renderCanvas();
      openCalibrationModal(metrics.lengthPx);
    } else if (mode === 'measure') {
      const newMeasurement = {
        id: Date.now(),
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        lengthPx: metrics.lengthPx,
        lengthInches: metrics.lengthInches,
        angleDeg: metrics.angleDeg,
        color: COLORS[measurements.length % COLORS.length]
      };

      measurements.push(newMeasurement);
      activePoint = null;
      hidePill();
      hideLoupe();

      updateMeasurementsList();
      undoBtn.disabled = false;
      clearMeasurementsBtn.disabled = false;
      clearLogBtn.disabled = false;

      statusMessage.textContent = `Measurement #${measurements.length} pinned (${newMeasurement.lengthInches.toFixed(2)} in). Tap or click any point to measure another feature.`;
      interactiveInstruction.textContent = 'Tap or click point 1 to start your next measurement.';
      renderCanvas();
    }
  }

  // --- Mouse & Touch Pointer Event Listeners ---
  mainCanvas.addEventListener('pointerdown', (e) => {
    if (!image) return;
    isLastPointerTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    isMouseOverCanvas = true;

    try {
      mainCanvas.setPointerCapture(e.pointerId);
    } catch (_) {}

    const coords = getCanvasCoordinates(e);
    pointerDownStart = {
      x: coords.x,
      y: coords.y,
      clientX: e.clientX,
      clientY: e.clientY,
      time: Date.now()
    };

    if (!activePoint) {
      // First point established
      activePoint = { x: coords.x, y: coords.y };
      currentMouse = { ...coords };
      hasJustSetFirstPoint = true;

      if (mode === 'calibrate') {
        statusMessage.textContent = 'Point 1 set. Move and click/tap point 2 to finish calibration line.';
        interactiveInstruction.textContent = 'Drawing calibration line. Click or tap point 2 when aligned.';
      } else if (mode === 'measure') {
        statusMessage.textContent = 'Point 1 set. Move to see live distance. Click or tap point 2 to save measurement.';
        interactiveInstruction.textContent = 'Live distance is displayed near cursor and bottom bar. Tap point 2 to pin.';
      }

      const metrics = calculateMetrics(activePoint, currentMouse);
      updatePill(e, metrics);
      if (loupeEnabled) updateLoupe(coords, isLastPointerTouch);
      renderCanvas();
    } else {
      // activePoint already existed before this pointerdown
      hasJustSetFirstPoint = false;
      currentMouse = { ...coords };
      if (loupeEnabled) updateLoupe(coords, isLastPointerTouch);
      renderCanvas();
    }
  });

  mainCanvas.addEventListener('pointermove', (e) => {
    if (!image) return;
    isLastPointerTouch = e.pointerType === 'touch' || e.pointerType === 'pen';

    // On touch, if finger is not touching down and no line is in progress, ignore
    if (isLastPointerTouch && !pointerDownStart && !activePoint) return;

    const coords = getCanvasCoordinates(e);
    currentMouse = { ...coords };
    isMouseOverCanvas = true;

    if (activePoint) {
      const metrics = calculateMetrics(activePoint, currentMouse);

      // Update sidebar readouts
      if (mode === 'calibrate') {
        liveInchReadout.textContent = metrics.lengthPx.toFixed(1);
        livePxReadout.textContent = metrics.lengthPx.toFixed(1);
        updateMobileReadout(`${metrics.lengthPx.toFixed(1)} px`, `${metrics.angleDeg.toFixed(0)}°`);
      } else {
        liveInchReadout.textContent = metrics.lengthInches !== null 
          ? metrics.lengthInches.toFixed(2) 
          : '0.00';
        livePxReadout.textContent = metrics.lengthPx.toFixed(1);
        const inchStr = metrics.lengthInches !== null ? `${metrics.lengthInches.toFixed(2)} in` : '-- in';
        updateMobileReadout(inchStr, `${metrics.lengthPx.toFixed(1)} px • ${metrics.angleDeg.toFixed(0)}°`);
      }
      liveAngleReadout.textContent = `${metrics.angleDeg.toFixed(1)}°`;

      updatePill(e, metrics);
    } else {
      hidePill();
    }

    if (loupeEnabled && isMouseOverCanvas) {
      updateLoupe(coords, isLastPointerTouch);
    }

    renderCanvas();
  });

  mainCanvas.addEventListener('pointerup', (e) => {
    if (!image) return;
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const coords = getCanvasCoordinates(e);

    try {
      mainCanvas.releasePointerCapture(e.pointerId);
    } catch (_) {}

    if (isTouch) {
      hideLoupe();
    }

    if (pointerDownStart && activePoint) {
      const dist = Math.hypot(coords.x - pointerDownStart.x, coords.y - pointerDownStart.y);

      // Case 1: Continuous drag-to-measure (finger or mouse was dragged > 12px)
      if (dist > 12) {
        finishMeasurementLine(activePoint, { x: coords.x, y: coords.y }, e);
        pointerDownStart = null;
        hasJustSetFirstPoint = false;
        return;
      }

      // Case 2: Tap-based interaction
      if (hasJustSetFirstPoint) {
        // This was the tap that established Point 1. Leave activePoint ready for Point 2!
        hasJustSetFirstPoint = false;
      } else {
        // This was the tap for Point 2! Complete the line!
        finishMeasurementLine(activePoint, { x: coords.x, y: coords.y }, e);
      }
    }

    pointerDownStart = null;
  });

  mainCanvas.addEventListener('pointercancel', () => {
    pointerDownStart = null;
    hasJustSetFirstPoint = false;
    hideLoupe();
  });

  mainCanvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') {
      isMouseOverCanvas = false;
      hidePill();
      hideLoupe();
      if (!activePoint) {
        currentMouse = null;
      }
      renderCanvas();
    }
  });

  // --- Calibration Modal & Logic ---
  function openCalibrationModal(pixelLength) {
    modalPixelSpan.textContent = pixelLength.toFixed(1);
    calibrationModal.style.display = 'flex';
    referenceDistanceInput.value = '1.0';
    referenceDistanceInput.focus();
    referenceDistanceInput.select();
  }

  function closeCalibrationModal() {
    calibrationModal.style.display = 'none';
  }

  saveCalibrationBtn.addEventListener('click', () => {
    applyCalibration();
  });

  referenceDistanceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      applyCalibration();
    } else if (e.key === 'Escape') {
      cancelCalibration();
    }
  });

  cancelCalibrationBtn.addEventListener('click', () => {
    cancelCalibration();
  });

  function cancelCalibration() {
    closeCalibrationModal();
    tempCalibrationLine = null;
    statusMessage.textContent = 'Calibration cancelled. Click two points on the image to calibrate scale.';
    setMode('calibrate');
  }

  function applyCalibration() {
    const val = parseFloat(referenceDistanceInput.value);
    if (isNaN(val) || val <= 0) {
      alert('Please enter a valid positive number for the actual distance in inches.');
      referenceDistanceInput.focus();
      return;
    }

    if (!tempCalibrationLine) return;

    // Calculate pixel-to-inch ratio
    // pixelsPerInch = pixelDistance / actualDistanceInches
    pixelsPerInch = tempCalibrationLine.lengthPx / val;
    calibrationLine = {
      ...tempCalibrationLine,
      lengthInches: val
    };

    // Update any existing measurements to the new scale
    measurements.forEach(m => {
      m.lengthInches = m.lengthPx / pixelsPerInch;
    });
    updateMeasurementsList();

    closeCalibrationModal();
    updateCalibrationDisplay();
    setMode('measure');

    statusMessage.textContent = `Scale calibrated! (1 in = ${pixelsPerInch.toFixed(1)} px). Now click anywhere to measure distances.`;
  }

  function updateCalibrationDisplay() {
    if (pixelsPerInch && calibrationLine) {
      scaleChip.style.display = 'flex';
      scaleValue.textContent = `1 in = ${pixelsPerInch.toFixed(1)} px`;

      calRatio.textContent = `1 in = ${pixelsPerInch.toFixed(2)} px`;
      calRefLength.textContent = `${calibrationLine.lengthInches.toFixed(2)} inches`;
      calPixelLength.textContent = `${calibrationLine.lengthPx.toFixed(1)} px`;
    } else {
      scaleChip.style.display = 'none';
      calRatio.textContent = 'Not calibrated';
      calRefLength.textContent = '--';
      calPixelLength.textContent = '--';
    }
  }

  // --- Measurements List Sidebar ---
  function updateMeasurementsList() {
    measurementCount.textContent = measurements.length;
    if (mobileBadgeCount) {
      mobileBadgeCount.textContent = measurements.length;
    }
    measurementsList.innerHTML = '';

    if (measurements.length === 0) {
      measurementsList.innerHTML = '<div class="empty-list-message">No measurements taken yet.</div>';
      return;
    }

    measurements.forEach((m, idx) => {
      const item = document.createElement('div');
      item.className = 'measurement-item';
      item.innerHTML = `
        <div class="item-left">
          <span class="color-dot" style="background: ${m.color}"></span>
          <span class="item-index">#${idx + 1}</span>
          <div>
            <div class="item-val">${m.lengthInches.toFixed(2)} in</div>
            <div class="item-sub">${m.lengthPx.toFixed(1)} px • ${m.angleDeg.toFixed(0)}°</div>
          </div>
        </div>
        <button class="delete-item-btn" data-id="${m.id}" title="Delete measurement">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      `;

      item.querySelector('.delete-item-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        deleteMeasurement(m.id);
      });

      measurementsList.appendChild(item);
    });
  }

  function deleteMeasurement(id) {
    measurements = measurements.filter(m => m.id !== id);
    updateMeasurementsList();
    undoBtn.disabled = measurements.length === 0;
    clearMeasurementsBtn.disabled = measurements.length === 0;
    clearLogBtn.disabled = measurements.length === 0;
    renderCanvas();
  }

  // --- Toolbar Actions ---
  function updateLoupeBtnUI() {
    toggleLoupeBtn.classList.toggle('btn-primary', loupeEnabled);
    toggleLoupeBtn.classList.toggle('btn-outline', !loupeEnabled);
    const full = loupeEnabled ? '🔍 Loupe: On' : '🔍 Loupe: Off';
    const short = loupeEnabled ? '🔍 Loupe' : '🔍 Off';
    toggleLoupeBtn.innerHTML = `<span class="tool-btn-full">${full}</span><span class="tool-btn-short">${short}</span>`;
  }

  toggleLoupeBtn.addEventListener('click', () => {
    loupeEnabled = !loupeEnabled;
    updateLoupeBtnUI();
    if (!loupeEnabled) {
      hideLoupe();
    } else if (currentMouse) {
      const containerRect = canvasContainer.getBoundingClientRect();
      const coords = {
        x: currentMouse.x,
        y: currentMouse.y,
        clientX: containerRect.left + (currentMouse.x / mainCanvas.width) * containerRect.width,
        clientY: containerRect.top + (currentMouse.y / mainCanvas.height) * containerRect.height
      };
      updateLoupe(coords, isLastPointerTouch);
    }
  });

  // --- Mobile Drawer Toggle Listeners ---
  function openMobileDrawer() {
    if (sidebar) sidebar.classList.add('mobile-open');
    if (sidebarBackdrop) sidebarBackdrop.classList.add('mobile-open');
    if (mobileDrawerBtn) mobileDrawerBtn.classList.add('open');
  }

  function closeMobileDrawer() {
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (sidebarBackdrop) sidebarBackdrop.classList.remove('mobile-open');
    if (mobileDrawerBtn) mobileDrawerBtn.classList.remove('open');
  }

  if (mobileDrawerBtn) {
    mobileDrawerBtn.addEventListener('click', () => {
      const isOpen = sidebar && sidebar.classList.contains('mobile-open');
      if (isOpen) {
        closeMobileDrawer();
      } else {
        openMobileDrawer();
      }
    });
  }

  if (closeDrawerBtn) {
    closeDrawerBtn.addEventListener('click', closeMobileDrawer);
  }

  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener('click', closeMobileDrawer);
  }

  recalibrateBtn.addEventListener('click', () => {
    // Clear existing reference line and prompt user to draw a new one
    calibrationLine = null;
    tempCalibrationLine = null;
    updateCalibrationDisplay();
    setMode('calibrate');
    statusMessage.textContent = 'Existing reference line cleared. Click two points on the image to set new calibration.';
    renderCanvas();
  });

  undoBtn.addEventListener('click', () => {
    if (measurements.length > 0) {
      measurements.pop();
      updateMeasurementsList();
      undoBtn.disabled = measurements.length === 0;
      clearMeasurementsBtn.disabled = measurements.length === 0;
      clearLogBtn.disabled = measurements.length === 0;
      renderCanvas();
    }
  });

  clearMeasurementsBtn.addEventListener('click', () => {
    if (measurements.length > 0 && confirm('Clear all measurement lines from the image?')) {
      measurements = [];
      updateMeasurementsList();
      undoBtn.disabled = true;
      clearMeasurementsBtn.disabled = true;
      clearLogBtn.disabled = true;
      renderCanvas();
    }
  });

  clearLogBtn.addEventListener('click', () => {
    clearMeasurementsBtn.click();
  });

  // Export / Download Annotated Image
  exportImageBtn.addEventListener('click', () => {
    if (!image) return;

    // Temporary canvas for crisp export with reference legend
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = mainCanvas.width;
    exportCanvas.height = mainCanvas.height;
    const eCtx = exportCanvas.getContext('2d');

    // Draw main canvas content
    eCtx.drawImage(mainCanvas, 0, 0);

    // Draw Watermark / Legend in bottom corner
    const legendText = pixelsPerInch 
      ? `Calibrated Scale: 1 inch = ${pixelsPerInch.toFixed(2)} px | Image Measure Tool`
      : 'Image Measure Tool';
    
    eCtx.save();
    eCtx.font = '14px "JetBrains Mono", monospace';
    const textW = eCtx.measureText(legendText).width;
    eCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    eCtx.fillRect(16, exportCanvas.height - 40, textW + 24, 28);
    eCtx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    eCtx.strokeRect(16, exportCanvas.height - 40, textW + 24, 28);
    eCtx.fillStyle = '#f8fafc';
    eCtx.fillText(legendText, 28, exportCanvas.height - 22);
    eCtx.restore();

    // Trigger download
    const link = document.createElement('a');
    link.download = `measured-image-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  });

  // --- Keyboard Shortcuts & Touch Cancel ---
  if (statusBanner) {
    statusBanner.addEventListener('click', () => {
      if (activePoint) {
        activePoint = null;
        hidePill();
        hideLoupe();
        statusMessage.textContent = 'Active measurement cancelled. Tap or click any point to start again.';
        renderCanvas();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    // ESC cancels active line drawing
    if (e.key === 'Escape') {
      if (activePoint) {
        activePoint = null;
        hidePill();
        hideLoupe();
        statusMessage.textContent = 'Active measurement cancelled. Tap or click any point to start again.';
        renderCanvas();
      }
    }
    // Ctrl+Z or Cmd+Z undos last measurement
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (!undoBtn.disabled) {
        undoBtn.click();
      }
    }
  });

  // --- Drag & Drop, File Upload, Paste ---
  browseBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      loadImageFromFile(e.target.files[0]);
    }
  });

  loadSampleBtn.addEventListener('click', generateSampleImage);
  loadSampleBtnDropzone.addEventListener('click', generateSampleImage);

  // Drag & drop handlers
  ['dragenter', 'dragover'].forEach(eventName => {
    viewportWrapper.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    viewportWrapper.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('dragover');
    }, false);
  });

  viewportWrapper.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      loadImageFromFile(e.dataTransfer.files[0]);
    }
  });

  // Clipboard paste image listener
  window.addEventListener('paste', (e) => {
    if (e.clipboardData && e.clipboardData.items) {
      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          loadImageFromFile(blob);
          break;
        }
      }
    }
  });

  // Initialize state
  setMode('idle');
});
