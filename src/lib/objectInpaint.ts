/**
 * Iterative boundary-diffusion inpainting for client-side object removal.
 * Works purely on RGBA pixel arrays so it can be unit tested in Node and run
 * directly on HTML5 Canvas ImageData without any paid API calls.
 */
export function inpaintMaskedPixels(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  width: number,
  height: number,
  iterations = 18
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(rgba);
  const workingMask = new Uint8Array(mask);
  const total = width * height;

  if (total === 0 || rgba.length < total * 4 || mask.length < total) {
    return output;
  }

  // First pass: propagate known boundary colors inward layer by layer (fast marching feel)
  const nextMask = new Uint8Array(workingMask);
  const maxPasses = Math.max(1, Math.min(200, Math.max(width, height)));

  for (let pass = 0; pass < maxPasses; pass += 1) {
    let remaining = 0;
    const filledIndices: number[] = [];

    for (let y = 0; y < height; y += 1) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x += 1) {
        const idx = rowOffset + x;
        if (workingMask[idx] === 0) continue;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          const nRow = ny * width;
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const nIdx = nRow + nx;
            if (workingMask[nIdx] !== 0) continue;

            const w = dx === 0 || dy === 0 ? 1.0 : 0.707;
            const p = nIdx * 4;
            rSum += output[p] * w;
            gSum += output[p + 1] * w;
            bSum += output[p + 2] * w;
            weightSum += w;
          }
        }

        if (weightSum > 0) {
          const p = idx * 4;
          output[p] = Math.round(rSum / weightSum);
          output[p + 1] = Math.round(gSum / weightSum);
          output[p + 2] = Math.round(bSum / weightSum);
          output[p + 3] = 255;
          nextMask[idx] = 0;
          filledIndices.push(idx);
        } else {
          remaining += 1;
        }
      }
    }

    for (let i = 0; i < filledIndices.length; i += 1) {
      workingMask[filledIndices[i]] = 0;
    }

    if (filledIndices.length === 0 || remaining === 0) break;
  }

  // Second pass: smooth only originally masked pixels to eliminate seam artifacts
  const smoothPasses = Math.max(0, Math.min(40, iterations));
  const temp = new Uint8ClampedArray(output);

  for (let pass = 0; pass < smoothPasses; pass += 1) {
    temp.set(output);
    for (let y = 1; y < height - 1; y += 1) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x += 1) {
        const idx = rowOffset + x;
        if (mask[idx] === 0) continue;

        const p = idx * 4;
        const pL = (idx - 1) * 4;
        const pR = (idx + 1) * 4;
        const pU = (idx - width) * 4;
        const pD = (idx + width) * 4;

        output[p] = Math.round((temp[p] * 2 + temp[pL] + temp[pR] + temp[pU] + temp[pD]) / 6);
        output[p + 1] = Math.round((temp[p + 1] * 2 + temp[pL + 1] + temp[pR + 1] + temp[pU + 1] + temp[pD + 1]) / 6);
        output[p + 2] = Math.round((temp[p + 2] * 2 + temp[pL + 2] + temp[pR + 2] + temp[pU + 2] + temp[pD + 2]) / 6);
      }
    }
  }

  return output;
}

export function countMaskedPixels(mask: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i] > 0) count += 1;
  }
  return count;
}
