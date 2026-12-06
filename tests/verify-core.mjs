import assert from 'node:assert/strict';
import test from 'node:test';
import gifencPkg from 'gifenc';
const { GIFEncoder } = gifencPkg;
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { computeSliceGrid } from '../src/utils/spriteSlicer.ts';
import { computeDrawRect } from '../src/utils/canvasRenderer.ts';
import { getEffectiveFrameDelayMs, quantizeFrameRgba } from '../src/utils/exporters.ts';

/**
 * Minimal strict GIF89a binary parser for verifying encoded output:
 * header, logical screen dimensions, NETSCAPE2.0 loop, GCE disposal/transparency/delay, frame count, trailer.
 */
function parseGifBinary(bytes) {
  const header = String.fromCharCode(...bytes.slice(0, 6));
  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  const packed = bytes[10];
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 3 * (1 << ((packed & 0x07) + 1)) : 0;

  let pos = 13 + gctSize;
  const frames = [];
  let loopCount = null;
  let pendingGce = null;

  while (pos < bytes.length) {
    const introducer = bytes[pos++];
    if (introducer === 0x3b) {
      // Trailer
      return { header, width, height, loopCount, frames, endedCleanly: true };
    }
    if (introducer === 0x21) {
      const label = bytes[pos++];
      if (label === 0xf9) {
        // Graphic Control Extension
        const blockSize = bytes[pos++];
        assert.equal(blockSize, 4, 'GCE block size must be 4');
        const gcePacked = bytes[pos++];
        const delayCs = bytes[pos] | (bytes[pos + 1] << 8);
        pos += 2;
        const transparentIndex = bytes[pos++];
        const terminator = bytes[pos++];
        assert.equal(terminator, 0, 'GCE must end with 0x00 terminator');
        pendingGce = {
          disposal: (gcePacked >> 2) & 0x07,
          transparentFlag: (gcePacked & 0x01) === 1,
          delayCs,
          delayMs: delayCs * 10,
          transparentIndex,
        };
      } else if (label === 0xff) {
        // Application Extension
        const blockSize = bytes[pos++];
        const appId = String.fromCharCode(...bytes.slice(pos, pos + blockSize));
        pos += blockSize;
        if (appId === 'NETSCAPE2.0') {
          const subLen = bytes[pos++];
          assert.equal(subLen, 3);
          const subId = bytes[pos++];
          assert.equal(subId, 1);
          loopCount = bytes[pos] | (bytes[pos + 1] << 8);
          pos += 2;
          assert.equal(bytes[pos++], 0);
        } else {
          while (bytes[pos] !== 0) pos += bytes[pos] + 1;
          pos++;
        }
      } else {
        while (bytes[pos] !== 0) pos += bytes[pos] + 1;
        pos++;
      }
    } else if (introducer === 0x2c) {
      // Image Descriptor
      const left = bytes[pos] | (bytes[pos + 1] << 8);
      const top = bytes[pos + 2] | (bytes[pos + 3] << 8);
      const imgW = bytes[pos + 4] | (bytes[pos + 5] << 8);
      const imgH = bytes[pos + 6] | (bytes[pos + 7] << 8);
      const imgPacked = bytes[pos + 8];
      pos += 9;
      const hasLct = (imgPacked & 0x80) !== 0;
      if (hasLct) {
        pos += 3 * (1 << ((imgPacked & 0x07) + 1));
      }
      // LZW minimum code size + sub-blocks
      pos += 1;
      while (bytes[pos] !== 0) {
        pos += bytes[pos] + 1;
      }
      pos += 1;
      frames.push({ left, top, imgW, imgH, gce: pendingGce });
      pendingGce = null;
    } else {
      throw new Error(`Unexpected GIF block 0x${introducer.toString(16)} at offset ${pos - 1}`);
    }
  }

  return { header, width, height, loopCount, frames, endedCleanly: false };
}

test('Sprite Sheet Grid: row-major, col-major, margins/spacing, and invalid overflow', () => {
  const rowGrid = computeSliceGrid(256, 128, {
    rows: 2,
    cols: 4,
    marginX: 0,
    marginY: 0,
    spacingX: 0,
    spacingY: 0,
    order: 'row-major',
    skipEmpty: true,
    importMode: 'replace',
  });
  assert.equal(rowGrid.valid, true);
  assert.equal(rowGrid.tileWidth, 64);
  assert.equal(rowGrid.tileHeight, 64);
  assert.equal(rowGrid.rects.length, 8);
  assert.deepEqual(
    { x: rowGrid.rects[1].x, y: rowGrid.rects[1].y },
    { x: 64, y: 0 }
  );

  const colGrid = computeSliceGrid(256, 128, {
    rows: 2,
    cols: 4,
    marginX: 0,
    marginY: 0,
    spacingX: 0,
    spacingY: 0,
    order: 'col-major',
    skipEmpty: true,
    importMode: 'replace',
  });
  assert.deepEqual(
    { x: colGrid.rects[1].x, y: colGrid.rects[1].y },
    { x: 0, y: 64 }
  );

  const spaced = computeSliceGrid(134, 68, {
    rows: 2,
    cols: 4,
    marginX: 2,
    marginY: 2,
    spacingX: 2,
    spacingY: 2,
    order: 'row-major',
    skipEmpty: false,
    importMode: 'replace',
  });
  assert.equal(spaced.valid, true);
  assert.equal(spaced.tileWidth, 31);
  assert.equal(spaced.tileHeight, 31);

  const invalid = computeSliceGrid(32, 32, {
    rows: 4,
    cols: 4,
    marginX: 20,
    marginY: 0,
    spacingX: 0,
    spacingY: 0,
    order: 'row-major',
    skipEmpty: false,
    importMode: 'replace',
  });
  assert.equal(invalid.valid, false);
});

test('Canvas fitMode calculations preserve aspect ratio cleanly', () => {
  const contain = computeDrawRect(100, 50, 200, 200, 'contain');
  assert.deepEqual(contain, { dx: 0, dy: 50, dw: 200, dh: 100 });

  const center = computeDrawRect(64, 64, 128, 128, 'center');
  assert.deepEqual(center, { dx: 32, dy: 32, dw: 64, dh: 64 });
});

test('Transparent quantization isolates pure black opaque pixels from transparent index 0', () => {
  // 4 pixels: [transparent], [pure black opaque], [orange opaque], [semi-transparent below threshold]
  const rgba = new Uint8ClampedArray([
    0, 0, 0, 0,
    0, 0, 0, 255,
    255, 77, 26, 255,
    255, 255, 255, 40,
  ]);

  const res = quantizeFrameRgba(rgba, 4, true, 128, 'crisp-pixel');
  assert.equal(res.hasTransparent, true);
  assert.equal(res.transparentIndex, 0);
  // Transparent pixels map to 0
  assert.equal(res.indices[0], 0);
  assert.equal(res.indices[3], 0);
  // Pure black opaque pixel MUST NOT map to transparent index 0!
  assert.notEqual(res.indices[1], 0);
  assert.deepEqual(res.palette[res.indices[1]], [0, 0, 0]);
  // Orange opaque pixel preserves exact RGB without quantization shift
  assert.deepEqual(res.palette[res.indices[2]], [255, 77, 26]);
});

test('Rich-color (>256 unique colors) quantization fallback preserves transparent index 0', () => {
  const w = 32;
  const h = 32;
  const count = w * h;
  const rgba = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    const off = i * 4;
    if (i < 64) {
      rgba[off + 3] = 0; // transparent top band
    } else {
      rgba[off] = (i * 7) & 255;
      rgba[off + 1] = (i * 13) & 255;
      rgba[off + 2] = (i * 29) & 255;
      rgba[off + 3] = 255;
    }
  }

  const res = quantizeFrameRgba(rgba, count, true, 128, 'high');
  assert.equal(res.hasTransparent, true);
  assert.equal(res.transparentIndex, 0);
  assert.ok(res.palette.length <= 256);
  for (let i = 0; i < 64; i++) assert.equal(res.indices[i], 0);
  for (let i = 64; i < count; i++) assert.notEqual(res.indices[i], 0);
});

test('GIF89a binary output passes header, disposal=2 anti-ghosting, transparency, and per-frame timing checks', () => {
  const w = 16;
  const h = 16;
  const delays = [80, 120, 200];
  const gif = GIFEncoder();

  delays.forEach((delay, idx) => {
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Draw moving 4x4 orange block so each frame differs in position
    const startX = idx * 4;
    for (let y = 4; y < 8; y++) {
      for (let x = startX; x < startX + 4; x++) {
        const off = (y * w + x) * 4;
        rgba[off] = 255;
        rgba[off + 1] = 77;
        rgba[off + 2] = 26;
        rgba[off + 3] = 255;
      }
    }
    const q = quantizeFrameRgba(rgba, w * h, true, 128, 'crisp-pixel');
    gif.writeFrame(q.indices, w, h, {
      palette: q.palette,
      delay,
      repeat: idx === 0 ? 0 : undefined,
      transparent: q.hasTransparent,
      transparentIndex: q.transparentIndex,
      dispose: 2,
    });
  });

  gif.finish();
  const bytes = gif.bytes();
  const parsed = parseGifBinary(bytes);

  assert.equal(parsed.header, 'GIF89a');
  assert.equal(parsed.endedCleanly, true);
  assert.equal(parsed.width, 16);
  assert.equal(parsed.height, 16);
  assert.equal(parsed.loopCount, 0);
  assert.equal(parsed.frames.length, 3);

  parsed.frames.forEach((f, idx) => {
    assert.equal(f.gce.disposal, 2, 'Disposal must be 2 (restore-bg) to prevent ghosting');
    assert.equal(f.gce.transparentFlag, true);
    assert.equal(f.gce.transparentIndex, 0);
    assert.equal(f.gce.delayMs, delays[idx]);
  });
});

test('Frame timing quantizer enforces browser-safe >=20ms centisecond steps', () => {
  const dummyFrame = {
    id: 'f1',
    name: 'f1',
    width: 16,
    height: 16,
    durationMs: 135,
    canvas: null,
    thumbnailUrl: '',
  };
  assert.equal(
    getEffectiveFrameDelayMs(dummyFrame, { fps: 10, useGlobalFps: true, loop: true, onionSkin: false }),
    100
  );
  assert.equal(
    getEffectiveFrameDelayMs(dummyFrame, { fps: 12, useGlobalFps: true, loop: true, onionSkin: false }),
    80
  );
  assert.equal(
    getEffectiveFrameDelayMs(dummyFrame, { fps: 10, useGlobalFps: false, loop: true, onionSkin: false }),
    140
  );
});

test('PNG ZIP bundle structure round-trips cleanly via fflate', () => {
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const manifestJson = JSON.stringify({ frameCount: 2, width: 64, height: 64 });
  const zipBytes = zipSync(
    {
      'frame_001.png': fakePng,
      'frame_002.png': fakePng,
      'manifest.json': strToU8(manifestJson),
    },
    { level: 0 }
  );

  // Verify ZIP local file header signature PK\x03\x04
  assert.deepEqual(Array.from(zipBytes.slice(0, 4)), [0x50, 0x4b, 0x03, 0x04]);

  const unzipped = unzipSync(zipBytes);
  assert.deepEqual(Object.keys(unzipped).sort(), ['frame_001.png', 'frame_002.png', 'manifest.json']);
  assert.deepEqual(Array.from(unzipped['frame_001.png']), Array.from(fakePng));
  assert.equal(JSON.parse(strFromU8(unzipped['manifest.json'])).frameCount, 2);
});
