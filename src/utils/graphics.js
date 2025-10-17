const clamp = (value) => Math.max(0, Math.min(255, value));

const hexToRgb = (hex) => {
  if (!hex) return null;
  let normalized = hex.replace('#', '');
  if (normalized.length === 3) {
    normalized = normalized.split('').map((ch) => ch + ch).join('');
  }
  if (normalized.length !== 6) return null;
  const intVal = parseInt(normalized, 16);
  if (Number.isNaN(intVal)) return null;
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255
  };
};

export const adjustColor = (hex, amount = 0) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const factor = amount;
  const r = clamp(Math.round(rgb.r + 255 * factor));
  const g = clamp(Math.round(rgb.g + 255 * factor));
  const b = clamp(Math.round(rgb.b + 255 * factor));
  return `rgb(${r}, ${g}, ${b})`;
};

export const createStripedPattern = (ctx, baseColor, accentColor) => {
  if (!ctx || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  if (!canvas) return null;
  const size = 24;
  canvas.width = size;
  canvas.height = size;
  const patternCtx = canvas.getContext('2d');
  if (!patternCtx) return null;
  patternCtx.fillStyle = baseColor;
  patternCtx.fillRect(0, 0, size, size);
  patternCtx.strokeStyle = accentColor;
  patternCtx.lineWidth = 4;
  patternCtx.beginPath();
  patternCtx.moveTo(-size * 0.25, size * 0.75);
  patternCtx.lineTo(size * 0.75, -size * 0.25);
  patternCtx.moveTo(size * 0.25, size * 1.25);
  patternCtx.lineTo(size * 1.25, size * 0.25);
  patternCtx.stroke();
  return ctx.createPattern(canvas, 'repeat');
};
