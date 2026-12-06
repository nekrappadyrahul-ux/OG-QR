import { useEffect, useRef, useState, type CSSProperties } from 'react';
import qrcode from 'qrcode-generator';
import JSZip from 'jszip';
import { CrtBackground } from '@designcodeio/threeui/components/CrtBackground';
import '@designcodeio/threeui/style.css';

type QRCodeInstance = ReturnType<typeof qrcode>;
type ScanMode = 'safe' | 'balanced' | 'art';
type ArtPreset = 'reference' | 'mosaic' | 'portrait' | 'halftone' | 'neon' | 'minimal';

const ART_PRESETS: { id: ArtPreset; name: string; note: string; accent: string; shape: 'square' | 'round' | 'soft'; accentMix: number }[] = [
  { id: 'reference', name: 'Red reference', note: 'Pixel · crimson', accent: '#e7293c', shape: 'square', accentMix: 0.38 },
  { id: 'mosaic', name: 'Image mosaic', note: 'Photo · full color', accent: '#7d8dff', shape: 'square', accentMix: 0.04 },
  { id: 'portrait', name: 'Pixel portrait', note: 'Portrait · crisp', accent: '#f08c62', shape: 'square', accentMix: 0.12 },
  { id: 'halftone', name: 'Soft halftone', note: 'Dot · fluid', accent: '#e64f9b', shape: 'round', accentMix: 0.18 },
  { id: 'neon', name: 'Neon flow', note: 'Soft pixel · vivid', accent: '#3bd6d0', shape: 'soft', accentMix: 0.24 },
  { id: 'minimal', name: 'Scan-safe', note: 'Clean · reliable', accent: '#f4f4f2', shape: 'square', accentMix: 0 },
];

const PRINT_300 = 472;
const PRINT_600 = 944;
const MAX_BATCH_QRS = 50;

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const objectUrlRef = useRef('');
  const batchDownloadUrlRef = useRef('');

  const [content, setContent] = useState('https://example.com');
  const [fileName, setFileName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [saturation, setSaturation] = useState(1);
  const [dotSize, setDotSize] = useState(0.82);
  const [dotSpacing, setDotSpacing] = useState(0);
  const [dotRoundness, setDotRoundness] = useState(1);
  const [colorIntensity, setColorIntensity] = useState(92);
  const [mode, setMode] = useState<ScanMode>('safe');
  const [artPreset, setArtPreset] = useState<ArtPreset>('reference');
  const [caption, setCaption] = useState('');
  const [stampBorder, setStampBorder] = useState(true);
  const [perforation, setPerforation] = useState(false);
  const [borderThickness, setBorderThickness] = useState(10);
  const [whiteBorder, setWhiteBorder] = useState(true);
  const [stampBackground, setStampBackground] = useState('#fffdf8');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [validation, setValidation] = useState<'idle' | 'checking' | 'success' | 'failure'>('idle');
  const [motionSpeed, setMotionSpeed] = useState(0.5);
  const [motionPaused, setMotionPaused] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchStatus, setBatchStatus] = useState('');
  const [batchError, setBatchError] = useState('');
  const [batchDownloadUrl, setBatchDownloadUrl] = useState('');

  useEffect(() => {
    if (!imageUrl) {
      imageRef.current = null;
      window.requestAnimationFrame(() => renderPreview());
      return;
    }
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      window.requestAnimationFrame(() => renderPreview());
    };
    image.onerror = () => setError('Could not load this image. Please choose another file.');
    image.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    if (batchDownloadUrlRef.current) URL.revokeObjectURL(batchDownloadUrlRef.current);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => renderPreview(), 60);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, imageUrl, zoom, offsetX, offsetY, brightness, contrast, saturation,
    dotSize, dotSpacing, dotRoundness, colorIntensity, mode, artPreset, caption, stampBorder,
    perforation, borderThickness, whiteBorder, stampBackground]);

  function loadQR(value: string): QRCodeInstance {
    const payload = value.trim() || 'https://example.com';
    try {
      const qr = qrcode(0, 'H');
      qr.addData(payload);
      qr.make();
      return qr;
    } catch {
      throw new Error('This content is too long for a QR code. Use a shorter URL or text.');
    }
  }

  function getAlignmentPositions(version: number): number[] {
    if (version === 1) return [];
    const counts = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
      [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54],
      [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
      [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82],
      [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]];
    return counts[version] ?? [];
  }

  function isProtected(x: number, y: number, count: number, version: number) {
    const finder = (x < 9 && y < 9) || (x >= count - 8 && y < 9) || (x < 9 && y >= count - 8);
    if (finder) return true;
    if (x === 6 || y === 6) return true;
    if (x === 8 || y === 8) return true;
    if (y === count - 8 || x === count - 8) return true;

    for (const ax of getAlignmentPositions(version)) {
      for (const ay of getAlignmentPositions(version)) {
        if (Math.abs(ax - 6) < 8 && Math.abs(ay - 6) < 8) continue;
        if (Math.abs(ax - (count - 7)) < 8 && Math.abs(ay - 6) < 8) continue;
        if (Math.abs(ax - 6) < 8 && Math.abs(ay - (count - 7)) < 8) continue;
        if (Math.max(Math.abs(x - ax), Math.abs(y - ay)) <= 2) return true;
      }
    }
    return false;
  }

  function paintAlignment(ctx: CanvasRenderingContext2D, cx: number, cy: number, cell: number) {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(cx - 2 * cell, cy - 2 * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - cell, cy - cell, 3 * cell, 3 * cell);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(cx - 0.5 * cell, cy - 0.5 * cell, cell, cell);
  }

  function paintFinder(ctx: CanvasRenderingContext2D, left: number, top: number, cell: number) {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(left, top, 7 * cell, 7 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left + cell, top + cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(left + 2 * cell, top + 2 * cell, 3 * cell, 3 * cell);
  }

  function colorAtLuminance(rgb: [number, number, number], target: number): [number, number, number] {
    const luminance = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
    if (luminance < target) {
      const amount = (target - luminance) / Math.max(1, 255 - luminance);
      return rgb.map(channel => channel + (255 - channel) * amount) as [number, number, number];
    }
    const amount = target / Math.max(1, luminance);
    return rgb.map(channel => channel * amount) as [number, number, number];
  }

  function prepareImage(size: number) {
    const image = imageRef.current;
    if (!image) return null;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    const cover = Math.max(size / image.width, size / image.height) * zoom;
    const width = image.width * cover;
    const height = image.height * cover;
    const x = (size - width) / 2 + offsetX * size / 100;
    const y = (size - height) / 2 + offsetY * size / 100;
    ctx.drawImage(image, x, y, width, height);
    const data = ctx.getImageData(0, 0, size, size);
    const pixels = data.data;
    const brightnessFactor = brightness * 2.55;
    const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    for (let i = 0; i < pixels.length; i += 4) {
      let r = contrastFactor * (pixels[i] - 128) + 128 + brightnessFactor;
      let g = contrastFactor * (pixels[i + 1] - 128) + 128 + brightnessFactor;
      let b = contrastFactor * (pixels[i + 2] - 128) + 128 + brightnessFactor;
      if (saturation !== 1) {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = gray + (r - gray) * saturation;
        g = gray + (g - gray) * saturation;
        b = gray + (b - gray) * saturation;
      }
      pixels[i] = Math.max(0, Math.min(255, r));
      pixels[i + 1] = Math.max(0, Math.min(255, g));
      pixels[i + 2] = Math.max(0, Math.min(255, b));
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  }

  function renderQR(canvas: HTMLCanvasElement, size: number, payload = content, updateUI = true, scanMode = mode) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (updateUI) setError('Canvas is unavailable. Try another browser.');
      return false;
    }
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = whiteBorder ? '#ffffff' : stampBackground;
    ctx.fillRect(0, 0, size, size);

    let qr: QRCodeInstance;
    try { qr = loadQR(payload); }
    catch (caught) {
      if (updateUI) {
        setError(caught instanceof Error ? caught.message : 'Could not generate the QR code.');
        setReady(false);
        setValidation('idle');
        return false;
      }
      throw caught;
    }

    const count = qr.getModuleCount();
    const border = stampBorder ? borderThickness * size / 472 : 0;
    const quietModules = 4;
    const available = size - border * 2;
    const qrSize = available * 0.82;
    const qrLeft = (size - qrSize) / 2;
    const qrTop = (size - qrSize) / 2;
    const dataArea = qrSize;
    const dataCell = dataArea / (count + quietModules * 2);
    const quietPixels = quietModules * dataCell;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qrLeft - quietPixels * 0.25, qrTop - quietPixels * 0.25,
      qrSize + quietPixels * 0.5, qrSize + quietPixels * 0.5);

    const imageCanvas = prepareImage(512);
    const imageCtx = imageCanvas?.getContext('2d', { willReadFrequently: true });
    const imagePixels = imageCtx?.getImageData(0, 0, 512, 512).data ?? null;
    const actualCodeLeft = qrLeft + quietPixels;
    const actualCodeTop = qrTop + quietPixels;
    const version = Math.max(1, Math.min(40, (count - 17) / 4));
    const preset = ART_PRESETS.find(option => option.id === artPreset) ?? ART_PRESETS[0];

    for (let y = 0; y < count; y++) {
      for (let x = 0; x < count; x++) {
        if (isProtected(x, y, count, version)) {
          ctx.fillStyle = qr.isDark(y, x) ? '#10131a' : '#ffffff';
          ctx.fillRect(actualCodeLeft + x * dataCell, actualCodeTop + y * dataCell, dataCell, dataCell);
          continue;
        }
        const dark = qr.isDark(y, x);
        const cx = actualCodeLeft + (x + 0.5) * dataCell;
        const cy = actualCodeTop + (y + 0.5) * dataCell;

        let rgb: [number, number, number] = dark ? [24, 27, 34] : [242, 242, 238];

        if (imagePixels && scanMode !== 'safe' && colorIntensity > 0) {
          const sx = Math.min(511, Math.max(0, Math.floor((x + 0.5) / count * 512)));
          const sy = Math.min(511, Math.max(0, Math.floor((y + 0.5) / count * 512)));
          const index = (sy * 512 + sx) * 4;
          const source: [number, number, number] = [imagePixels[index], imagePixels[index + 1], imagePixels[index + 2]];
          const sourceLuminance = source[0] * 0.299 + source[1] * 0.587 + source[2] * 0.114;
          const accent = hexToRgb(preset.accent);
          const blend = preset.accentMix * (colorIntensity / 100);
          const tinted = source.map((channel, i) => channel * (1 - blend) + accent[i] * blend) as [number, number, number];
          const amount = scanMode === 'balanced'
            ? Math.min(0.72, colorIntensity / 100)
            : Math.min(0.88, colorIntensity / 100);
          const targetLuminance = dark
            ? (scanMode === 'art' ? 16 + sourceLuminance * 0.34 : 20 + sourceLuminance * 0.23)
            : (scanMode === 'art' ? 184 + sourceLuminance * 0.27 : 192 + sourceLuminance * 0.24);
          const photoColor = colorAtLuminance(tinted, targetLuminance);
          const baseColor: [number, number, number] = dark ? [24, 27, 34] : [242, 242, 238];
          rgb = photoColor.map((channel, i) => baseColor[i] * (1 - amount) + channel * amount) as [number, number, number];
        }

        const gap = dotSpacing * dataCell * 0.12;
        const moduleScale = preset.shape === 'round' ? Math.max(dotSize, 0.98) : dotSize;
        const side = Math.max(0.25, dataCell * moduleScale - (preset.shape === 'round' ? 0 : gap * 2));
        const left = cx - side / 2;
        const top = cy - side / 2;
        ctx.fillStyle = `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`;
        if (preset.shape === 'round') {
          ctx.beginPath();
          ctx.ellipse(cx, cy, side / 2, side * dotRoundness / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (preset.shape === 'soft' && typeof ctx.roundRect === 'function') {
          ctx.beginPath();
          ctx.roundRect(left, top, side, side, side * 0.24);
          ctx.fill();
        } else {
          ctx.fillRect(left, top, side, side);
        }
      }
    }

    for (const ax of getAlignmentPositions(version)) {
      for (const ay of getAlignmentPositions(version)) {
        if (Math.abs(ax - 6) < 8 && Math.abs(ay - 6) < 8) continue;
        if (Math.abs(ax - (count - 7)) < 8 && Math.abs(ay - 6) < 8) continue;
        if (Math.abs(ax - 6) < 8 && Math.abs(ay - (count - 7)) < 8) continue;
        paintAlignment(ctx,
          actualCodeLeft + (ax + 0.5) * dataCell,
          actualCodeTop + (ay + 0.5) * dataCell,
          dataCell);
      }
    }

    paintFinder(ctx, actualCodeLeft, actualCodeTop, dataCell);
    paintFinder(ctx, actualCodeLeft + (count - 7) * dataCell, actualCodeTop, dataCell);
    paintFinder(ctx, actualCodeLeft, actualCodeTop + (count - 7) * dataCell, dataCell);

    if (stampBorder) {
      ctx.strokeStyle = whiteBorder ? '#ffffff' : stampBackground;
      ctx.lineWidth = border;
      ctx.strokeRect(border / 2, border / 2, size - border, size - border);
      ctx.strokeStyle = '#d8d1ca';
      ctx.lineWidth = Math.max(1, size / 472);
      ctx.strokeRect(border * 0.72, border * 0.72, size - border * 1.44, size - border * 1.44);
    }

    if (perforation) {
      ctx.save();
      ctx.fillStyle = '#d3ccca';
      const step = size / 24;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        ctx.arc((i + 0.5) * step, border * 0.38, Math.max(1, size / 472), 0, Math.PI * 2);
        ctx.arc((i + 0.5) * step, size - border * 0.38, Math.max(1, size / 472), 0, Math.PI * 2);
        ctx.arc(border * 0.38, (i + 0.5) * step, Math.max(1, size / 472), 0, Math.PI * 2);
        ctx.arc(size - border * 0.38, (i + 0.5) * step, Math.max(1, size / 472), 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    if (caption.trim()) {
      ctx.fillStyle = '#24202d';
      ctx.font = `600 ${Math.max(10, size * 0.022)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(caption.trim().slice(0, 48), size / 2, size - border * 0.22);
    }
    if (updateUI) {
      setError('');
      setReady(true);
      setValidation('idle');
    }
    return true;
  }

  function renderPreview() {
    const canvas = canvasRef.current;
    if (canvas) renderQR(canvas, PRINT_300);
  }

  function onUpload(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG or WEBP image.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Image must be smaller than 12 MB.');
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setImageUrl(url);
    setFileName(file.name);
    setError('');
  }

  function resetImage() {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setBrightness(0);
    setContrast(0);
    setSaturation(1);
  }

  function crc32(bytes: Uint8Array) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  async function addPngDpi(blob: Blob, dpi: number) {
    const source = new Uint8Array(await blob.arrayBuffer());
    const ppm = Math.round(dpi / 0.0254);
    const chunk = new Uint8Array(21);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4);
    view.setUint32(8, ppm);
    view.setUint32(12, ppm);
    chunk[16] = 1;
    const content = chunk.slice(4, 17);
    const crc = crc32(content);
    view.setUint32(17, crc);
    const output = new Uint8Array(source.length + chunk.length);
    output.set(source.slice(0, 33), 0);
    output.set(chunk, 33);
    output.set(source.slice(33), 33 + chunk.length);
    return new Blob([output], { type: 'image/png' });
  }

  async function download(size: number, label: string, dpi = 0) {
    if (!ready) return;
    const output = document.createElement('canvas');
    if (!renderQR(output, size)) return;
    output.toBlob(async blob => {
      if (!blob) { setError('PNG export failed. Please try again.'); return; }
      const finalBlob = dpi ? await addPngDpi(blob, dpi) : blob;
      const url = URL.createObjectURL(finalBlob);
      const link = document.createElement('a');
      link.download = `QR-STUDIO-${label}-${size}PX.png`;
      link.href = url;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  async function downloadBatch() {
    const payloads = batchText.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    if (!payloads.length) {
      setBatchError('Enter at least one URL or text value.');
      return;
    }
    if (payloads.length > MAX_BATCH_QRS) {
      setBatchError(`A batch can contain at most ${MAX_BATCH_QRS} entries.`);
      return;
    }

    setBatchBusy(true);
    setBatchError('');
    if (batchDownloadUrlRef.current) URL.revokeObjectURL(batchDownloadUrlRef.current);
    batchDownloadUrlRef.current = '';
    setBatchDownloadUrl('');
    setBatchStatus(`Rendering 0 of ${payloads.length} QR codes…`);
    try {
      const archive = new JSZip();
      for (let index = 0; index < payloads.length; index += 1) {
        const canvas = document.createElement('canvas');
        try {
          if (!renderQR(canvas, PRINT_300, payloads[index], false)) {
            throw new Error('Canvas is unavailable.');
          }
        } catch (caught) {
          const reason = caught instanceof Error ? caught.message : 'Could not generate this QR code.';
          throw new Error(`Entry ${index + 1}: ${reason}`);
        }
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(result => result ? resolve(result) : reject(new Error(`PNG export failed for entry ${index + 1}.`)), 'image/png');
        });
        archive.file(`QR-STUDIO-${String(index + 1).padStart(2, '0')}.png`, blob);
        setBatchStatus(`Rendering ${index + 1} of ${payloads.length} QR codes…`);
        await new Promise<void>(resolve => window.setTimeout(resolve, 0));
      }

      setBatchStatus('Packing ZIP…');
      const blob = await archive.generateAsync({ type: 'blob', compression: 'STORE' }, metadata => {
        setBatchStatus(`Packing ZIP… ${Math.round(metadata.percent)}%`);
      });
      const url = URL.createObjectURL(blob);
      batchDownloadUrlRef.current = url;
      setBatchDownloadUrl(url);
      setBatchStatus(`ZIP ready with ${payloads.length} PNG files.`);
    } catch (caught) {
      setBatchError(caught instanceof Error ? caught.message : 'Batch export failed. Please try again.');
      setBatchStatus('');
    } finally {
      setBatchBusy(false);
    }
  }

  async function validateExport() {
    if (!ready) return;
    setValidation('checking');
    const decode = async (scanMode: ScanMode) => {
      const output = document.createElement('canvas');
      if (!renderQR(output, PRINT_300, content, false, scanMode)) {
        setValidation('failure');
        return;
      }
      const { default: jsQR } = await import('jsqr');
      const ctx = output.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable');
      const image = ctx.getImageData(0, 0, output.width, output.height);
      return jsQR(image.data, image.width, image.height);
    };
    try {
      const payload = content.trim() || 'https://example.com';
      let result = await decode(mode);
      if (result?.data !== payload && mode !== 'safe') {
        setMode('safe');
        result = await decode('safe');
      }
      setValidation(result?.data === payload ? 'success' : 'failure');
    } catch {
      setValidation('failure');
    }
  }

  const contrastLabel = mode === 'safe' ? 'High' : mode === 'balanced' ? 'Good' : 'Variable';
  const batchCount = batchText.split(/\r?\n/).filter(value => value.trim()).length;

  return <main className="app-shell" data-motion-paused={motionPaused} style={{ '--motion-speed': motionSpeed } as CSSProperties}>
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
    <header className="topbar">
      <a className="brand" href="#" aria-label="QR Studio home"><span className="brand-mark">✳</span><span>QR STUDIO</span></a>
      <nav className="top-nav"><a href="#studio">Studio</a><a href="#presets">Styles</a><a href="#export">Export</a></nav>
      <span className="status"><i /> PRIVATE · IN-BROWSER</span>
    </header>

    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow"><span className="eyebrow-dot" /> QR ART · REAL-WORLD READY</p>
        <h1>Turn images<br />into <em>scannable art.</em></h1>
        <p className="intro">Create vivid, image-integrated QR codes that carry a real payload—then fine-tune, validate and print every detail.</p>
        <div className="hero-actions">
          <a className="hero-primary" href="#studio">Create your QR <span>↗</span></a>
          <a className="hero-link" href="#presets">Explore styles <span>↘</span></a>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" />
        <div className="hero-glass"><span>✳</span><b>IMAGE<br />IN MOTION</b><i>40 mm / 300 DPI</i></div>
        <div className="hero-chip">COLOR · CONTRAST · CODE</div>
      </div>
    </section>

    <section className="art-strip" aria-label="QR Studio highlights">
      <article>
        <span className="art-strip-index">01</span>
        <div><strong>Image as the signal</strong><small>Your photo becomes a pixel map—not a logo pasted over the code.</small></div>
      </article>
      <article>
        <span className="art-strip-index">02</span>
        <div><strong>Built for the real world</strong><small>Protected finder patterns and quiet zones preserve reliable scanning.</small></div>
      </article>
      <article>
        <span className="art-strip-index">03</span>
        <div><strong>Ready to print</strong><small>Export 300 or 600 DPI artwork sized for a 40 × 40 mm stamp.</small></div>
      </article>
    </section>

    <section className="workspace" id="studio">
      <aside className="panel control-panel">
        <div className="section-title"><span className="step-number">01</span><div><h2>Start with a story</h2><p>What should your QR open?</p></div></div>
        <label htmlFor="content">LINK OR TEXT</label>
        <input id="content" className="text-input" value={content} onChange={e => setContent(e.target.value)} placeholder="https://yourwebsite.com" />

        <div className="section-title image-section-title"><span className="step-number">02</span><div><h2>Bring your image</h2><p>It will shape the color of every pixel.</p></div></div>
        <FolderUpload fileName={fileName} imageUrl={imageUrl} onUpload={onUpload} onRemove={() => { setImageUrl(''); setFileName(''); }} />

        <div className="section-title image-section-title" id="presets"><span className="step-number">03</span><div><h2>Pick your flow</h2><p>Each style reshapes the image pixels.</p></div></div>
        <div className="preset-grid">
          {ART_PRESETS.map(option => <button key={option.id} className={`preset-card ${artPreset === option.id ? 'selected' : ''}`} onClick={() => setArtPreset(option.id)} aria-pressed={artPreset === option.id}>
            <span className="preset-swatch" style={{ '--swatch': option.accent } as CSSProperties}><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>
            <span className="preset-label"><strong>{option.name}</strong><small>{option.note}</small></span>
            <span className="preset-check">✓</span>
          </button>)}
        </div>

        <div className="section-title image-section-title"><span className="step-number">04</span><div><h2>Fine-tune the image</h2><p>Crop and color locally on your device.</p></div></div>
        <Range label="Image zoom" value={zoom} min={0.6} max={2.8} step={0.05} display={`${zoom.toFixed(2)}×`} onChange={setZoom} />
        <Range label="Image position X" value={offsetX} min={-100} max={100} display={`${offsetX}%`} onChange={setOffsetX} />
        <Range label="Image position Y" value={offsetY} min={-100} max={100} display={`${offsetY}%`} onChange={setOffsetY} />
        <Range label="Brightness" value={brightness} min={-100} max={100} display={`${brightness}`} onChange={setBrightness} />
        <Range label="Contrast" value={contrast} min={-100} max={100} display={`${contrast}`} onChange={setContrast} />
        <Range label="Saturation" value={saturation} min={0} max={2} step={0.05} display={`${saturation.toFixed(2)}×`} onChange={setSaturation} />
        <button className="secondary-button" onClick={resetImage}>Reset image adjustments</button>

        <div className="section-title image-section-title"><span className="step-number">05</span><div><h2>Make it scan</h2><p>We keep image tones apart from QR tones.</p></div></div>
        <div className="mode-picker" role="radiogroup" aria-label="Scan quality mode">
          {(['safe', 'balanced', 'art'] as ScanMode[]).map(option =>
            <button key={option} role="radio" aria-checked={mode === option} className={mode === option ? 'active' : ''} onClick={() => setMode(option)}>
              <strong>{option === 'safe' ? 'Safe' : option === 'balanced' ? 'Balanced' : 'Art'}</strong>
              <small>{option === 'safe' ? 'Max contrast' : option === 'balanced' ? 'Recommended' : 'More color'}</small>
            </button>)}
        </div>
        <div className="quality-row"><span>Module contrast</span><strong>{contrastLabel}</strong></div>
        <Range label="Image visibility" value={colorIntensity} min={0} max={100} display={`${colorIntensity}%`} onChange={setColorIntensity} />
        {mode === 'art' && <p className="warning">Art mode is more expressive and may be harder for some cameras to scan.</p>}

        <details className="advanced-controls">
          <summary>Stamp details <span>40 mm · 300 DPI</span></summary>
          <Toggle label="Stamp border" checked={stampBorder} onChange={setStampBorder} />
          <Toggle label="Perforation" checked={perforation} onChange={setPerforation} />
          <Toggle label="White border" checked={whiteBorder} onChange={setWhiteBorder} />
          <Range label="Border thickness" value={borderThickness} min={4} max={24} display={`${borderThickness}px`} onChange={setBorderThickness} />
          <label htmlFor="stamp-bg">Stamp background</label>
          <input id="stamp-bg" className="color-input" type="color" value={stampBackground} onChange={e => setStampBackground(e.target.value)} />
          <label htmlFor="caption">Caption (optional)</label>
          <input id="caption" className="text-input" value={caption} onChange={e => setCaption(e.target.value)} placeholder="MADE WITH QR STUDIO" />
        </details>
        {error && <p className="error">{error}</p>}
      </aside>

      <section className="preview-panel">
        <div className="preview-head"><div><span className="live-dot" /> LIVE CANVAS <span className="preview-sub">· {ART_PRESETS.find(option => option.id === artPreset)?.name}</span></div><span className="preview-tag">40 × 40 MM <i /> LEVEL H</span></div>
        <div className="motion-controls">
          <div className="motion-title"><span className={`motion-orb ${motionPaused ? 'paused' : ''}`} /><div><span>MOTION ENGINE</span><strong>{motionPaused ? 'PAUSED' : 'LIVE'}</strong></div></div>
          <label className="motion-speed"><span>Speed</span><input aria-label="Animation speed" type="range" min="0.25" max="2" step="0.05" value={motionSpeed} onChange={event => setMotionSpeed(Number(event.target.value))} /><output>{motionSpeed.toFixed(2)}×</output></label>
          <button className="motion-toggle" type="button" onClick={() => setMotionPaused(value => !value)} aria-pressed={motionPaused}>{motionPaused ? 'Resume' : 'Pause'} motion</button>
        </div>
        <div className="preview-stage">
          {!motionPaused && <div className="crt-layer" aria-hidden="true">
            <CrtBackground variant="nintendo" speed={motionSpeed} motion={1} hue={0} saturation={1} brightness={1} opacity={1} />
          </div>}
          <div className="flow-preview">
            <div className="flow-image">{imageUrl ? <img src={imageUrl} alt="Original image being transformed" /> : <div className="empty-image"><span>✳</span><b>Your image<br />starts here</b></div>}<span className="flow-label">YOUR IMAGE</span></div>
            <span className="flow-arrow">⟶</span>
            <div className="qr-machine">
              <span className="machine-ring machine-ring-one" />
              <span className="machine-ring machine-ring-two" />
              <span className="machine-scanline" />
              <div className="paper"><canvas ref={canvasRef} aria-label="Image-integrated QR code preview" /><span className="flow-label">YOUR ART QR</span></div>
            </div>
          </div>
          <div className="qr-pipeline" aria-label="QR generation pipeline"><span>IMAGE SAMPLE</span><i /><span>QR MATRIX</span><i /><span>SCAN CHECK</span></div>
          <div className="preview-caption"><span className="caption-orb">✦</span><div><strong>{imageUrl ? 'Your image is in the mix.' : 'Upload an image to begin.'}</strong><small>{imageUrl ? 'Every module samples your photo, with dark and light tones kept apart.' : 'Your photo will be remapped into the QR modules—not placed behind them.'}</small></div></div>
        </div>

        <div className="validation" aria-live="polite">
          <div className="validation-copy"><span className={`validation-icon ${validation === 'success' ? 'verified' : validation === 'failure' ? 'failed' : ''}`}>{validation === 'success' ? '✓' : validation === 'failure' ? '!' : '↗'}</span><div><strong>{validation === 'success' ? 'Scan verified' : validation === 'failure' ? 'Could not verify this version' : validation === 'checking' ? 'Checking your QR…' : 'Ready when you are'}</strong><small>{validation === 'success' ? 'Payload matches your original text.' : validation === 'failure' ? 'Try Safe mode, or shorten your content.' : 'Decode it locally before you export.'}</small></div></div>
          <button className="validate" onClick={validateExport} disabled={!ready || validation === 'checking'}>{validation === 'checking' ? 'Checking…' : 'Test scan'}</button>
        </div>

        <section className="batch-panel" aria-labelledby="batch-title">
          <div className="batch-heading">
            <div><span className="batch-kicker">BATCH ENGINE</span><strong id="batch-title">Generate a QR set</strong><small>One URL or text value per line. Outputs match your current artwork settings.</small></div>
            <span className={`batch-count ${batchCount > MAX_BATCH_QRS ? 'over-limit' : ''}`}>{batchCount}/{MAX_BATCH_QRS}</span>
          </div>
          <textarea className="text-input batch-input" value={batchText} onChange={event => {
            if (batchDownloadUrlRef.current) URL.revokeObjectURL(batchDownloadUrlRef.current);
            batchDownloadUrlRef.current = '';
            setBatchDownloadUrl('');
            setBatchText(event.target.value);
            setBatchError('');
            setBatchStatus('');
          }} placeholder={'https://example.com\nA second link or text payload'} aria-label="Batch QR payloads" disabled={batchBusy} />
          <div className="batch-actions">
            <span>300 DPI · PNG · ZIP</span>
            <button className="batch-submit" onClick={downloadBatch} disabled={batchBusy || batchCount === 0 || batchCount > MAX_BATCH_QRS}>
              {batchBusy ? 'Building ZIP…' : 'Generate batch ZIP'}
            </button>
          </div>
          {batchCount > MAX_BATCH_QRS && <p className="batch-error error">Remove entries to stay within the {MAX_BATCH_QRS}-code batch limit.</p>}
          {batchStatus && <p className="batch-status" role="status">{batchStatus}</p>}
          {batchError && <p className="error batch-error" role="alert">{batchError}</p>}
          {batchDownloadUrl && <a className="batch-download" href={batchDownloadUrl} download={`QR-STUDIO-BATCH-${batchCount}.zip`}>Download ZIP</a>}
        </section>

        <div className="export" id="export">
          <div className="export-heading"><span className="export-icon">↓</span><div><span className="export-title">TAKE IT WITH YOU</span><span className="dimensions">Print-ready · 40 × 40 mm · PNG</span></div></div>
          <div className="export-actions">
            <button className="primary-export" onClick={() => download(PRINT_300, '40MM-300DPI', 300)}>Download · 300 DPI</button>
            <button onClick={() => download(PRINT_600, '40MM-600DPI', 600)}>600 DPI</button>
            {[2,4,8].map(n => <button key={n} onClick={() => download(472 * n, `${n}X`)}>{n}×</button>)}
          </div>
        </div>
        <p className="disclaimer">Always scan-test your exported QR with a phone camera before printing. Browser decoding helps, but can’t guarantee every device will read it.</p>
      </section>
    </section>
    <footer><span>✳ QR STUDIO</span><span>MADE OF YOUR IMAGE, NOT A TEMPLATE.</span></footer>
  </main>;
}

function Range({ label, value, min, max, step = 1, display, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; display: string;
  onChange: (value: number) => void;
}) {
  return <>
    <div className="range-label"><label>{label}</label><output>{display}</output></div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
  </>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="toggle">
    <span>{label}</span>
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
    <i />
  </label>;
}

/*
 * From Uiverse.io by Cobp - https://uiverse.io/Cobp/mighty-pig-13
 * MIT License, Copyright (c) Cobp (Fabio Cobb)
 */
function FolderUpload({ fileName, imageUrl, onUpload, onRemove }: {
  fileName: string;
  imageUrl: string;
  onUpload: (file?: File) => void;
  onRemove: () => void;
}) {
  return <>
    <label
      className="folder-upload-card"
      aria-label="Upload or replace source image"
      onDragOver={event => event.preventDefault()}
      onDrop={event => {
        event.preventDefault();
        onUpload(event.dataTransfer.files[0]);
      }}
    >
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => onUpload(event.target.files?.[0])} />
      <span className="folder-file" aria-hidden="true">
        <span className="work-5" />
        <span className="work-4" />
        <span className="work-3" />
        <span className="work-2" />
        <span className="work-1">
          <span className="folder-document">
            {imageUrl ? <img src={imageUrl} alt="" /> : <span>QR</span>}
          </span>
          <span className="folder-file-name">{fileName || 'Your image goes here'}</span>
        </span>
      </span>
      <span className="folder-instruction">{imageUrl ? 'Hover to see your image in motion' : 'Drop an image or click to browse'}</span>
      <span className="folder-formats">JPG · PNG · WEBP · MAX 12 MB</span>
    </label>
    {imageUrl && <button className="text-action" onClick={onRemove}>Remove image ×</button>}
  </>;
}
