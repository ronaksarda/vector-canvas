const socket = io();

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const btnPen = document.getElementById('btn-pen');
const btnEraser = document.getElementById('btn-eraser');
const btnClear = document.getElementById('btn-clear');
const btnThemeToggle = document.getElementById('btn-theme-toggle');
const sizePicker = document.getElementById('size-picker');
const sizePreviewDot = document.getElementById('size-preview-dot');
const cursorsLayer = document.getElementById('cursors-layer');
const usersCountText = document.getElementById('users-count-text');

// Custom Popover Color Picker elements
const popover = document.getElementById('color-picker-popover');
const pickerCanvas = document.getElementById('picker-canvas');
const pCtx = pickerCanvas.getContext('2d');
const previewCircle = document.getElementById('popover-preview-circle');
const hexText = document.getElementById('popover-hex-text');
const customSwatchContainer = document.getElementById('custom-swatch-container');
const customSwatchCore = document.getElementById('custom-swatch-core');

// Application States
let isDrawing = false;
let lastX = 0;
let lastY = 0;
let currentTool = 'pen'; // 'pen' or 'eraser'
let currentColor = '#f7768e'; // Default to first preset
let currentWidth = 5;
let strokesHistory = []; // In-memory history for resizing and theme redrawing

// Paper background definitions for Light / Dark
const PAPER_LIGHT = '#eef0f6';
const PAPER_DARK = '#14151f';

function getPaperColor() {
  const theme = document.documentElement.getAttribute('data-theme');
  return theme === 'light' ? PAPER_LIGHT : PAPER_DARK;
}

// Draw the Custom Color Picker Spectrum
function drawSpectrum() {
  const width = pickerCanvas.width;
  const height = pickerCanvas.height;
  
  // Horizontal Hue gradient
  let gradH = pCtx.createLinearGradient(0, 0, width, 0);
  gradH.addColorStop(0,    '#ff0000');
  gradH.addColorStop(0.17, '#ffff00');
  gradH.addColorStop(0.34, '#00ff00');
  gradH.addColorStop(0.51, '#00ffff');
  gradH.addColorStop(0.68, '#0000ff');
  gradH.addColorStop(0.85, '#ff00ff');
  gradH.addColorStop(1,    '#ff0000');
  pCtx.fillStyle = gradH;
  pCtx.fillRect(0, 0, width, height);

  // Vertical Saturation/Brightness overlay (white-to-transparent at top, black-to-transparent at bottom)
  let gradV = pCtx.createLinearGradient(0, 0, 0, height);
  gradV.addColorStop(0, 'rgba(255,255,255,1)');
  gradV.addColorStop(0.4, 'rgba(255,255,255,0)');
  gradV.addColorStop(0.6, 'rgba(0,0,0,0)');
  gradV.addColorStop(1, 'rgba(0,0,0,1)');
  pCtx.fillStyle = gradV;
  pCtx.fillRect(0, 0, width, height);
}
drawSpectrum();

// Helper to convert RGB component array to hex string
function rgbToHex(r, g, b) {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

// Drag & Pick color handler
let isPicking = false;
function pickColor(e) {
  const rect = pickerCanvas.getBoundingClientRect();
  let x = e.clientX - rect.left;
  let y = e.clientY - rect.top;
  
  // Clamp boundary limits
  x = Math.max(0, Math.min(pickerCanvas.width - 1, x));
  y = Math.max(0, Math.min(pickerCanvas.height - 1, y));
  
  // Read color values from pixel coordinate
  const imgData = pCtx.getImageData(x, y, 1, 1).data;
  const hex = rgbToHex(imgData[0], imgData[1], imgData[2]);
  
  currentColor = hex;
  
  // Update popup footer displays
  previewCircle.style.backgroundColor = currentColor;
  hexText.textContent = currentColor;
  
  // Deactivate preset borders
  presets.forEach(p => p.classList.remove('active'));
  customSwatchContainer.classList.add('active');
  
  activatePen();
  updateBrushPreview();
}

pickerCanvas.addEventListener('pointerdown', (e) => {
  isPicking = true;
  pickColor(e);
});

window.addEventListener('pointermove', (e) => {
  if (isPicking) pickColor(e);
});

window.addEventListener('pointerup', () => {
  isPicking = false;
});

// Toggle color spectrum popover
customSwatchContainer.addEventListener('click', (e) => {
  popover.classList.toggle('show');
  e.stopPropagation();
});

// Close popover when clicking anywhere else
window.addEventListener('pointerdown', (e) => {
  if (!popover.contains(e.target) && !customSwatchContainer.contains(e.target)) {
    popover.classList.remove('show');
  }
});

// Core Stroke Drawing Function
function drawStrokeSegment(x0, y0, x1, y1, color, size) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  
  // High-performance theme translation: if the segment matches any paper color,
  // render it as the current active paper color (acting as a background eraser)
  const drawColor = (color === PAPER_LIGHT || color === PAPER_DARK) ? getPaperColor() : color;
  
  ctx.strokeStyle = drawColor;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.closePath();
}

// Redraw entire strokes history (useful for resizing and theme changes)
function redrawCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  strokesHistory.forEach(s => {
    drawStrokeSegment(s.x0, s.y0, s.x1, s.y1, s.color, s.size);
  });
}

// Update the Brush Size & Color Preview Dot
function updateBrushPreview() {
  const displaySize = Math.max(4, Math.min(30, currentWidth));
  sizePreviewDot.style.width = `${displaySize}px`;
  sizePreviewDot.style.height = `${displaySize}px`;
  sizePreviewDot.style.backgroundColor = currentTool === 'eraser' ? getPaperColor() : currentColor;
  customSwatchCore.style.backgroundColor = currentColor;
  previewCircle.style.backgroundColor = currentColor;
  hexText.textContent = currentColor;
}

// Sync Preset Swatches Selection
const presets = document.querySelectorAll('.swatch:not(.custom-swatch)');
presets.forEach(swatch => {
  swatch.addEventListener('click', () => {
    // Remove active classes
    presets.forEach(p => p.classList.remove('active'));
    customSwatchContainer.classList.remove('active');
    
    // Select this swatch
    swatch.classList.add('active');
    currentColor = swatch.getAttribute('data-color');
    
    // Auto switch back to pen
    activatePen();
    updateBrushPreview();
  });
});

// Brush Size Slider Action
sizePicker.addEventListener('input', (e) => {
  currentWidth = parseInt(e.target.value, 10);
  updateBrushPreview();
});

// Tool Selection Controls
function activatePen() {
  currentTool = 'pen';
  btnPen.classList.add('active');
  btnEraser.classList.remove('active');
  updateBrushPreview();
}

// When eraser is active, it draws with the current theme's paper color
function activateEraser() {
  currentTool = 'eraser';
  btnEraser.classList.add('active');
  btnPen.classList.remove('active');
  updateBrushPreview();
}

btnPen.addEventListener('click', activatePen);
btnEraser.addEventListener('click', activateEraser);

// Keyboard Shortcuts (P: Pen, E: Eraser)
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'p') {
    activatePen();
  } else if (key === 'e') {
    activateEraser();
  }
});

// Theme Toggle Controls
btnThemeToggle.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', nextTheme);
  
  // Refresh color structures
  updateBrushPreview();
  redrawCanvas();
});

// Online User Count Badge Manager
const cursors = {};
function updateOnlineCount() {
  const N = Object.keys(cursors).length + 1; // Clients count + local user
  if (N === 1) {
    usersCountText.textContent = 'connected';
  } else {
    usersCountText.textContent = `${N} online`;
  }
}

// Resize Canvas Handler
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  redrawCanvas();
}
window.addEventListener('resize', resize);
resize(); // Init size

// Local Pointer Handlers
canvas.addEventListener('pointerdown', (e) => {
  isDrawing = true;
  lastX = e.clientX;
  lastY = e.clientY;
});

canvas.addEventListener('pointermove', (e) => {
  const x = e.clientX;
  const y = e.clientY;
  
  // Decide drawing color based on eraser tool
  const strokeColor = currentTool === 'eraser' ? getPaperColor() : currentColor;
  const strokeSize = currentWidth;
  
  // Broadcast local cursor position
  socket.emit('cursor_move', { x, y, color: strokeColor });

  if (!isDrawing) return;
  
  // Draw locally
  drawStrokeSegment(lastX, lastY, strokeColor, strokeColor, strokeSize);
  drawStrokeSegment(lastX, lastY, x, y, strokeColor, strokeSize);
  
  // Save locally for resize-redraw safety
  const segment = { x0: lastX, y0: lastY, x1: x, y1: y, color: strokeColor, size: strokeSize };
  strokesHistory.push(segment);
  
  // Broadcast to other peers via server
  socket.emit('draw_stroke', segment);
  
  lastX = x;
  lastY = y;
});

window.addEventListener('pointerup', () => {
  isDrawing = false;
});

// Clear canvas prompt and emission
btnClear.addEventListener('click', () => {
  if (confirm("Clear the board for everyone?")) {
    socket.emit('clear_board');
  }
});

// ==========================================
// Socket.IO Events
// ==========================================
socket.on('connect', () => {
  updateOnlineCount();
});

socket.on('init', (strokes) => {
  strokesHistory = strokes;
  redrawCanvas();
});

socket.on('draw_stroke', (s) => {
  strokesHistory.push(s);
  drawStrokeSegment(s.x0, s.y0, s.x1, s.y1, s.color, s.size);
});

socket.on('clear_board', () => {
  strokesHistory = [];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
});

socket.on('cursor_move', (data) => {
  if (!cursors[data.id]) {
    // Create new remote cursor elements (wrapper + teardrop + label)
    const wrapper = document.createElement('div');
    wrapper.className = 'cursor-wrapper';
    wrapper.innerHTML = `
      <div class="cursor-teardrop"></div>
      <div class="cursor-label">Guest (${data.id.slice(0, 4)})</div>
    `;
    cursorsLayer.appendChild(wrapper);
    cursors[data.id] = wrapper;
    updateOnlineCount();
  }
  
  const wrapper = cursors[data.id];
  // Apply position using translate transform
  wrapper.style.transform = `translate(${data.x}px, ${data.y}px)`;
  
  // Update teardrop color (map theme background eraser to matching theme color)
  const teardrop = wrapper.querySelector('.cursor-teardrop');
  if (teardrop) {
    teardrop.style.backgroundColor = (data.color === PAPER_LIGHT || data.color === PAPER_DARK) ? getPaperColor() : data.color;
  }
});

socket.on('cursor_remove', (id) => {
  if (cursors[id]) {
    cursors[id].remove();
    delete cursors[id];
    updateOnlineCount();
  }
});

// Initial Setup Call
updateBrushPreview();
document.getElementById('custom-swatch-container').classList.add('active'); // Start with picker active matching initial color
