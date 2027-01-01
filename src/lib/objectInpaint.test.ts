import test from 'node:test';
import assert from 'node:assert/strict';
import { countMaskedPixels, inpaintMaskedPixels } from './objectInpaint';

test('inpaintMaskedPixels fills masked pixels from surrounding background color', () => {
  const width = 5;
  const height = 5;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const mask = new Uint8Array(width * height);

  // Fill entire image with clean blue background (20, 80, 200, 255)
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = 20;
    rgba[i * 4 + 1] = 80;
    rgba[i * 4 + 2] = 200;
    rgba[i * 4 + 3] = 255;
  }

  // Place a bright red object in the center 3x3 and mask it
  for (let y = 1; y <= 3; y += 1) {
    for (let x = 1; x <= 3; x += 1) {
      const idx = y * width + x;
      rgba[idx * 4] = 255;
      rgba[idx * 4 + 1] = 0;
      rgba[idx * 4 + 2] = 0;
      mask[idx] = 1;
    }
  }

  assert.equal(countMaskedPixels(mask), 9);

  const result = inpaintMaskedPixels(rgba, mask, width, height, 6);
  const centerIdx = (2 * width + 2) * 4;
  assert.equal(result[centerIdx], 20);
  assert.equal(result[centerIdx + 1], 80);
  assert.equal(result[centerIdx + 2], 200);
  assert.equal(result[centerIdx + 3], 255);
});

test('inpaintMaskedPixels leaves unmasked pixels untouched', () => {
  const width = 4;
  const height = 4;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(120);
  const mask = new Uint8Array(width * height);

  // Single masked corner pixel
  rgba[0] = 0;
  rgba[1] = 0;
  rgba[2] = 0;
  mask[0] = 1;

  // Unmasked pixel with distinct value
  const keepIdx = 15 * 4;
  rgba[keepIdx] = 33;
  rgba[keepIdx + 1] = 77;
  rgba[keepIdx + 2] = 99;
  rgba[keepIdx + 3] = 255;

  const result = inpaintMaskedPixels(rgba, mask, width, height, 4);
  assert.equal(result[keepIdx], 33);
  assert.equal(result[keepIdx + 1], 77);
  assert.equal(result[keepIdx + 2], 99);
  assert.equal(result[0], 120);
});
