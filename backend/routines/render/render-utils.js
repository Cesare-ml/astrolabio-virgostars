"use strict";

const fs = require("fs");
const { createCanvas, loadImage } = require("canvas");

async function pngToBmp24bit(inputPath, outputPath) {
  const img = await loadImage(inputPath);
  const width = img.width;
  const height = img.height;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const rowSize = width * 3;
  const padding = (4 - (rowSize % 4)) % 4;
  const imageSize = (rowSize + padding) * height;

  const headerSize = 54;
  const fileSize = headerSize + imageSize;

  const bmp = Buffer.alloc(fileSize);

  bmp.write("BM");
  bmp.writeUInt32LE(fileSize, 2);
  bmp.writeUInt32LE(0, 6);
  bmp.writeUInt32LE(headerSize, 10);

  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(width, 18);
  bmp.writeInt32LE(height, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(0, 30);
  bmp.writeUInt32LE(imageSize, 34);

  let offset = headerSize;
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      bmp[offset++] = data[i + 2];
      bmp[offset++] = data[i + 1];
      bmp[offset++] = data[i + 0];
    }
    offset += padding;
  }

  fs.writeFileSync(outputPath, bmp);
}

module.exports = {
  pngToBmp24bit,
};