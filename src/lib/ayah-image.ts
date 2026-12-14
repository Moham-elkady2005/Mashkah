/**
 * Renders an ayah as a shareable 1080×1350 image (the size social apps expect
 * for posts and stories).
 *
 * Everything is drawn on a canvas at runtime so the site ships no image files
 * and the card always follows the current theme. Arabic shaping is handled by
 * the browser's text engine, and the fonts used are read from the page so the
 * image looks exactly like the mushaf.
 */

export type AyahImageInput = {
  text: string;
  surahName: string;
  ayahNumber: string;
  footer: string;
  dark: boolean;
  quranFamily: string;
  displayFamily: string;
};

export type AyahImageResult = {
  dataUrl: string;
  truncated: boolean;
};

const WIDTH = 1080;
const HEIGHT = 1350;

type Palette = {
  background: [string, string];
  glow: string;
  text: string;
  muted: string;
  accent: string;
  frame: string;
};

function getPalette(dark: boolean): Palette {
  return dark
    ? {
        background: ['#07120e', '#0c2a20'],
        glow: 'rgba(79, 169, 139, 0.16)',
        text: '#f1ecdf',
        muted: 'rgba(241, 236, 223, 0.55)',
        accent: '#79c7ab',
        frame: 'rgba(121, 199, 171, 0.32)',
      }
    : {
        background: ['#fffdf6', '#f1e9d8'],
        glow: 'rgba(12, 74, 59, 0.1)',
        text: '#14231d',
        muted: 'rgba(20, 35, 29, 0.55)',
        accent: '#0c4a3b',
        frame: 'rgba(12, 74, 59, 0.22)',
      };
}

/** Reads the real (hashed) next/font families from the rendered page. */
export function readFontFamilies(): { quranFamily: string; displayFamily: string } {
  const quranEl = document.querySelector('.quran-text');
  const displayEl = document.querySelector('.font-display');

  return {
    quranFamily: quranEl ? getComputedStyle(quranEl).fontFamily : 'serif',
    displayFamily: displayEl ? getComputedStyle(displayEl).fontFamily : 'serif',
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }

  if (line) lines.push(line);
  return lines;
}

type Layout = { size: number; lines: string[]; truncated: boolean };

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  maxWidth: number,
  maxHeight: number,
): Layout {
  const sizes = [66, 60, 54, 48, 44, 40, 36, 32, 28, 24];

  for (const size of sizes) {
    ctx.font = `700 ${size}px ${family}`;
    const lines = wrapText(ctx, text, maxWidth);
    const lineHeight = size * 1.85;

    if (lines.length * lineHeight <= maxHeight) {
      return { size, lines, truncated: false };
    }
  }

  // Very long ayahs (e.g. 2:282) cannot fit on one card. Keep the largest
  // readable size and mark the cut so the UI can warn the reader.
  const size = 24;
  ctx.font = `700 ${size}px ${family}`;
  const maxLines = Math.max(1, Math.floor(maxHeight / (size * 1.85)));
  const all = wrapText(ctx, text, maxWidth);
  const lines = all.slice(0, maxLines);

  if (all.length > maxLines) {
    lines[maxLines - 1] = `${lines[maxLines - 1]} …`;
  }

  return { size, lines, truncated: all.length > maxLines };
}

export async function renderAyahImage(input: AyahImageInput): Promise<AyahImageResult> {
  const { text, surahName, ayahNumber, footer, dark, quranFamily, displayFamily } = input;
  const palette = getPalette(dark);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');

  if (!ctx) throw new Error('Canvas is not supported in this browser');

  // Canvas uses the loaded fonts only if they are already available.
  await document.fonts.ready;

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, palette.background[0]);
  background.addColorStop(1, palette.background[1]);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.42, 40, WIDTH / 2, HEIGHT * 0.42, 640);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Double frame with cut corners, echoing the mushaf border ornaments.
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 3;
  roundRect(ctx, 38, 38, WIDTH - 76, HEIGHT - 76, 40);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  roundRect(ctx, 58, 58, WIDTH - 116, HEIGHT - 116, 28);
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  for (const [x, y] of [
    [38, 38],
    [WIDTH - 38, 38],
    [38, HEIGHT - 38],
    [WIDTH - 38, HEIGHT - 38],
  ]) {
    diamond(ctx, x, y, 9);
    ctx.fill();
  }

  // Header: brand + subtitle.
  ctx.fillStyle = palette.accent;
  ctx.font = `600 52px ${displayFamily}`;
  ctx.fillText('مشكاة', WIDTH / 2, 128);

  ctx.fillStyle = palette.muted;
  ctx.font = `400 26px ${displayFamily}`;
  ctx.fillText('القرآن الكريم', WIDTH / 2, 186);

  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 90, 226);
  ctx.lineTo(WIDTH / 2 + 90, 226);
  ctx.stroke();

  // Ayah body, vertically centred between the header and the footer.
  const bodyTop = 320;
  const bodyHeight = 700;
  const layout = fitText(ctx, text, quranFamily, 840, bodyHeight);
  const lineHeight = layout.size * 1.85;
  const bodyMiddle = bodyTop + bodyHeight / 2;
  const firstY = bodyMiddle - ((layout.lines.length - 1) * lineHeight) / 2;

  ctx.fillStyle = palette.text;
  ctx.font = `700 ${layout.size}px ${quranFamily}`;
  layout.lines.forEach((line, index) => {
    ctx.fillText(line, WIDTH / 2, firstY + index * lineHeight);
  });

  // Footer: surah, ayah, then the site address.
  ctx.strokeStyle = palette.frame;
  ctx.beginPath();
  ctx.moveTo(WIDTH / 2 - 140, 1120);
  ctx.lineTo(WIDTH / 2 + 140, 1120);
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.font = `600 38px ${displayFamily}`;
  ctx.fillText(`سورة ${surahName} · الآية ${ayahNumber}`, WIDTH / 2, 1176);

  ctx.fillStyle = palette.muted;
  ctx.font = `400 26px ${displayFamily}`;
  ctx.fillText(footer, WIDTH / 2, 1236);

  return { dataUrl: canvas.toDataURL('image/png'), truncated: layout.truncated };
}

/** Converts a data URL into a File for the Web Share API. */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, base64] = dataUrl.split(',');
  const mime = header.match(/data:(.*?);/)?.[1] ?? 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new File([bytes], filename, { type: mime });
}
