import { GifReader } from 'omggif';

// Keep the composited frame and at most one disposal backup, independent of animation length.
export class GifTimeline {
  private readonly reader: GifReader;
  private readonly ends: number[] = [];
  private readonly pixels: ImageData;
  private readonly context: CanvasRenderingContext2D;
  private readonly background: number[];
  private backup: Uint8ClampedArray | null = null;
  private index = -1;
  readonly duration: number;

  constructor(bytes: Uint8Array, canvas: HTMLCanvasElement) {
    const reader = new GifReader(bytes);
    this.reader = reader;
    if (!reader.width || !reader.height || reader.width * reader.height > 16_777_216 || !reader.numFrames())
      throw new Error('Unsupported GIF dimensions or empty animation');
    let end = 0;
    for (let i = 0; i < reader.numFrames(); i++) {
      const frame = reader.frameInfo(i);
      if (
        !frame.width ||
        !frame.height ||
        frame.x + frame.width > reader.width ||
        frame.y + frame.height > reader.height
      )
        throw new Error('Invalid GIF frame dimensions');
      end += frame.delay < 2 ? 0.1 : frame.delay / 100;
      this.ends.push(end);
    }
    this.duration = end;
    canvas.width = reader.width;
    canvas.height = reader.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    this.context = context;
    this.pixels = context.createImageData(reader.width, reader.height);
    const color = 13 + bytes[11] * 3;
    this.background = bytes[10] & 0x80 ? [bytes[color], bytes[color + 1], bytes[color + 2], 255] : [0, 0, 0, 0];
    this.draw(0);
  }

  draw(seconds: number): void {
    let lo = 0;
    let hi = this.ends.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (seconds < this.ends[mid]) hi = mid;
      else lo = mid + 1;
    }
    if (lo === this.index) return;
    if (lo < this.index) {
      this.pixels.data.fill(0);
      this.index = -1;
    }
    const pixels = this.pixels.data;
    while (this.index < lo) {
      if (this.index >= 0) {
        const previous = this.reader.frameInfo(this.index);
        if (previous.disposal === 3 && this.backup) pixels.set(this.backup);
        if (previous.disposal === 2) {
          const row = new Uint8ClampedArray(previous.width * 4);
          if (previous.transparent_index === null) {
            for (let x = 0; x < row.length; x += 4) row.set(this.background, x);
          }
          for (let y = previous.y; y < previous.y + previous.height; y++)
            pixels.set(row, 4 * (y * this.reader.width + previous.x));
        }
      }
      this.index++;
      this.backup = this.reader.frameInfo(this.index).disposal === 3 ? pixels.slice() : null;
      this.reader.decodeAndBlitFrameRGBA(this.index, pixels);
    }
    this.context.putImageData(this.pixels, 0, 0);
  }
}
