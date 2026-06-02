import imagemin from 'imagemin';
import imageminPngquant from 'imagemin-pngquant';
import fs from 'fs/promises';
import path from 'path';

export async function compressFile(inputPath, outputPath, options = {}) {
  const quality = options.quality ?? 80;
  const max = Math.min(100, quality);
  const min = Math.max(0, Math.round(quality * 0.6));

  const inputBuffer = await fs.readFile(inputPath);
  const inputSize = inputBuffer.length;

  const result = await imagemin.buffer(inputBuffer, {
    plugins: [
      imageminPngquant({ quality: [min / 100, max / 100], speed: 1, strip: true }),
    ],
  });

  const outputBuffer = result?.length > 0 ? result : inputBuffer;
  const outputSize = outputBuffer.length;
  const savedBytes = inputSize - outputSize;
  const savedPercent = ((savedBytes / inputSize) * 100).toFixed(1);

  if (savedBytes > 0) {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, outputBuffer);
  }

  return { inputSize, outputSize, savedBytes, savedPercent };
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolveOutputPath(inputPath, outputDir, replace) {
  if (replace) return inputPath;
  const ext = path.extname(inputPath);
  const base = path.basename(inputPath, ext);
  const dir = outputDir ?? path.dirname(inputPath);
  return path.join(dir, `${base}.min${ext}`);
}