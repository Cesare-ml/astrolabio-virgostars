import fs from 'fs';
import path from 'path';
import { createCanvas, loadImage  } from 'canvas';
import * as THREE from 'three';


import sharp from 'sharp';

import { createRequire } from "module";
const require = createRequire(import.meta.url);
const Jimp = require("jimp");
const { firefox } = require("playwright");

import { fileURLToPath } from 'url';



// ricrea __dirname e __filename in ambiente ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
/*
function floydSteinberg(data, width, height) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const oldVal = data[i];
      const newVal = Math.round(oldVal / 16) * 16;
      data[i] = newVal;

      const err = oldVal - newVal;

      if (x + 1 < width)
        data[i + 1] += err * 7 / 16;

      if (y + 1 < height) {
        if (x > 0)
          data[i + width - 1] += err * 3 / 16;

        data[i + width] += err * 5 / 16;

        if (x + 1 < width)
          data[i + width + 1] += err * 1 / 16;
      }
    }
  }
}


function gammaCorrect(v) {
  return 255 * Math.pow(v / 255, 1 / 2.2);
}
*/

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

  // Header
  bmp.write("BM");
  bmp.writeUInt32LE(fileSize, 2);
  bmp.writeUInt32LE(0, 6);
  bmp.writeUInt32LE(headerSize, 10);

  // DIB
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(width, 18);
  bmp.writeInt32LE(height, 22);    // altezza positiva (bottom-up)
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);       // <<< 24 BIT >>>
  bmp.writeUInt32LE(0, 30);
  bmp.writeUInt32LE(imageSize, 34);

  // Pixel rows
  let offset = headerSize;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      bmp[offset++] = data[i + 2]; // R
      bmp[offset++] = data[i + 1]; // G
      bmp[offset++] = data[i + 0]; // B
    }
    offset += padding;  // se c'è
  }

  fs.writeFileSync(outputPath, bmp);
}


// piccola simulazione di canvas per Node
function createFakeCanvas(width, height, gl) {
  return {
    width,
    height,
    getContext: () => gl,
    addEventListener: () => {},
    removeEventListener: () => {},
    style: {},
  };
}

// Mock del document
global.document = {
  createElementNS: (ns, tag) => (tag === "img" ? {} : null),
};

function toPowerOfTwo(value) {
  return Math.pow(2, Math.ceil(Math.log2(value)));
}

async function imageToHeadlessTextureData(filePath) {
  let buffer = fs.readFileSync(filePath);
  let format = path.extname(filePath).toLowerCase();

  // 🔹 Converti sempre in PNG via sharp (gestisce WebP, JPG, AVIF, ecc.)
  try {
    buffer = await sharp(buffer)
      .ensureAlpha()
      .toFormat("png")
      .toBuffer();
  } catch (err) {
    console.error("❌ Errore conversione immagine:", filePath, err.message);
    throw err;
  }

  // 🔹 Ora `loadImage` può leggerla sempre
  const img = await loadImage(buffer);

  // 🔹 Forza dimensioni Power-Of-Two (512, 1024, ecc.)
  const potW = Math.pow(2, Math.ceil(Math.log2(img.width)));
  const potH = Math.pow(2, Math.ceil(Math.log2(img.height)));

  const canvasTmp = createCanvas(potW, potH);
  const ctx = canvasTmp.getContext("2d");
  ctx.drawImage(img, 0, 0, potW, potH);
  const imageData = ctx.getImageData(0, 0, potW, potH);

  return {
    data: new Uint8Array(imageData.data.buffer.slice(0)),
    width: potW,
    height: potH,
  };
}


// ✅ Override di ImageLoader di Three
THREE.ImageLoader.prototype.load = function (url, onLoad, onProgress, onError) {
  const loader = this;
  (async () => {
    try {
        let resolvedPath = url;
        if (url.startsWith("assets/")) {
        resolvedPath = path.resolve(process.cwd(), "node-cache", url);
        } else if (url.startsWith("../../../assets/")) {
        resolvedPath = path.resolve(process.cwd(), "node-cache", url.replace("../../../", ""));
        }

        if (!fs.existsSync(resolvedPath)) {
        console.warn("⚠️ Immagine mancante:", resolvedPath);
        return;
        }
        try {
            
        const imgData = await imageToHeadlessTextureData(resolvedPath);
        const texture = new THREE.DataTexture(
            imgData.data,
            imgData.width,
            imgData.height,
            THREE.RGBAFormat
        );
        texture.needsUpdate = true;
        texture.generateMipmaps = false;
        texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;

        onLoad && onLoad(texture.image); // simuliamo la callback standard
        } catch (err) {
        console.error("Errore caricamento immagine:", err);
        onError && onError(err);
        }
        
    } catch (err) {
        console.error("❌ Errore interno ImageLoader:", err);
        if (onError) onError(err);
    }
  })();
};

function copiaSoloAssetsUsati(urls) {
  const baseSource = path.resolve(__dirname, '../../../public');
  const baseTarget = path.resolve(__dirname, '../node-cache');

  let copiati = 0;
  const mancanti = [];

  for (let rel of urls) {
    // 🔧 Normalizza tutti i formati comuni
    rel = rel
      .replace(/^(\.\.\/)+/, '')   // rimuove eventuali "../../../"
      .replace(/^\/+/, '');        // rimuove "/" iniziali

    if (!rel.startsWith('assets/')) {
      console.warn('⏭️ Skip URL non valido dopo normalizzazione:', rel);
      continue;
    }

    const srcPath = path.join(baseSource, rel);
    const destPath = path.join(baseTarget, rel);

    if (!fs.existsSync(srcPath)) {
      mancanti.push(rel);
      continue;
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
    copiati++;
  }

  console.log(`📦 Copiati ${copiati}/${urls.length} asset in ${path.join(baseTarget, 'assets')}`);
  if (mancanti.length) {
    console.warn(`⚠️ ${mancanti.length} file non trovati:`);
    console.warn(mancanti.slice(0, 10).join('\n') + (mancanti.length > 10 ? '\n...' : ''));
  }
}


async function renderCartaAstraleToPngConBrowser(opzioni, lavagna, EINK_CONFIG) {
    let canvas_width = 1072;
    let canvas_height = 1072;
    let page_width = 1448;
    let page_height = 1072;

    if(EINK_CONFIG.display == '13.3p') {
      canvas_width = 1200;
      canvas_height = 1200;
      page_width = 1600;
      page_height = 1200;
    }
    
    if(EINK_CONFIG.display == '7.8p') {
      canvas_width = 1404;
      canvas_height = 1404;
      page_width = 1872;
      page_height = 1404;
    }


    function toFileUrl(p) {
        return "file://" + p.replace(/\\/g, "/");
    }

    // Percorso al Firefox locale nel bundle (usato solo se IS_BUNDLE_PROD=true)
    const IS_BUNDLE_PROD = process.env.IS_BUNDLE_PROD === 'true';
    const TMP_FIREFOX_DIR = process.env.PLAYWRIGHT_TEMP; // cartella temporanea

    let browser;
    if (IS_BUNDLE_PROD) {
      const firefoxExecutable = path.join(TMP_FIREFOX_DIR, 'firefox'); // eseguibile nel tmp
      browser = await firefox.launchPersistentContext(TMP_FIREFOX_DIR, {
          headless: true,
          executablePath: firefoxExecutable,
          args: [
              "--use-gl=egl",
              "--enable-webgl",
              "--ignore-gpu-blocklist",
              "--disable-software-rasterizer",
          ],
      });
    } else {
        // Launch normale (sviluppo/PC)
        browser = await firefox.launch({
            headless: true,
            args: [
                "--use-gl=egl",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--disable-software-rasterizer",
            ],
        });
    }
    const page = await browser.newPage();
    await page.setViewportSize({ width: page_width, height: page_height });

    await page.goto(toFileUrl(path.resolve(__dirname, "../views/page-template.html")));

    const assetsBase = "file://" + path.resolve(__dirname, "../views/assets") + "/";

    // Render della carta
    const result = await page.evaluate(async ({
        opzioni, lavagna, page_width, page_height, canvas_width, canvas_height, assetsBase, EINK_CONFIG
    }) => {

        const Grafici = window.Grafici;
        const THREE = window.THREE;
        const GI = Grafici.GestoreImmagini;

        const cleanPath = ref =>
            assetsBase +
            ref.replace(/^(\.\.\/)+/, "")
               .replace(/^\/+/, "")
               .replace(/^assets\//, "");

        GI.getImg = function (ref) {
            return new THREE.TextureLoader().load(cleanPath(ref));
        };

        GI.loadAsync = function (ref) {
            return new Promise((resolve, reject) => {
                new THREE.TextureLoader().load(cleanPath(ref), resolve, undefined, reject);
            });
        };

        const body = document.getElementsByTagName('body')[0];
        body.style.width = page_width + "px";
        body.style.height = page_height + "px";

        const canvas = document.getElementById("canvas");
        canvas.style.marginLeft = EINK_CONFIG.imgPaddingLeftPx + "px";
        canvas.style.marginTop = EINK_CONFIG.imgPaddingTopPx + "px";
        canvas.style.transform =
            `translate(-50%, -50%) scale(${EINK_CONFIG.imgScale}) rotate(${EINK_CONFIG.imgRotateDeg}deg)`;
        

        const renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,
            preserveDrawingBuffer: true,
        });

        renderer.setSize(canvas_width, canvas_height);
        renderer.setPixelRatio(1);

        Grafici.OggettiSempliciRender.setDimensioniCanvas({ x: canvas_width, y: canvas_height });
        let lineScaleFactorMultiplier = 2.5;
        if(EINK_CONFIG.display == '13.3p') {
          lineScaleFactorMultiplier = 4;
        }
        Grafici.OggettiSempliciRender.lineScaleFactorMultiplier = lineScaleFactorMultiplier;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
        camera.position.z = 3;
        camera.zoom = 1.29;
        camera.updateProjectionMatrix();
        
        const bgColor =
            (Grafici.SkinManager &&
            Grafici.SkinManager.skins?.[opzioni.settaggi?.skin_id]?.bgColor) ||
            0x00000000;
        scene.background = new THREE.Color(bgColor);

        let group;
        try {
            group = await Grafici.CartaAstraleCreaScena(
                opzioni,
                lavagna.radixRender,
                lavagna.transitiRender,
                lavagna.sinastriaRender
            );
        } catch (err) {
            console.error("Errore creando la carta astrale:", err);
            return "__ERROR_SENTINEL__";
        }

        scene.add(group);
        group.updateMatrixWorld(true);

        // Centro logico della carta: assumiamo che il grafico sia costruito attorno a 0,0,0
        const center = new THREE.Vector3(0, 0, 0);
        group.localToWorld(center);

        // Bounding box usata solo per la distanza camera
        const box = new THREE.Box3().setFromObject(group);
        const size = box.getSize(new THREE.Vector3()).length();

        if (isFinite(size) && size > 0) {
            camera.position.copy(
                center.clone().add(new THREE.Vector3(0, 0, size * 0.6))
            );
            camera.lookAt(center);
        }
        //aggiustamenti della posizione del grafico
        // per quando si mostrano i transiti
        
        if(opzioni.mostraTransiti) {
          camera.position.z += 0.35;
          //camera.position.y += 0.02;
          //camera.position.x += 0.03;
        }
        renderer.render(scene, camera);

        

        return "OK";
    }, { opzioni, lavagna, page_width, page_height, canvas_width, canvas_height, assetsBase, EINK_CONFIG });

    if (result !== "OK") {
        await browser.close();
        return "__ERROR_SENTINEL__";
    }

    // Screenshot della pagina
    const output_path = path.join(__dirname, "../exports/carta-astrale.png");
    await page.screenshot({ path: output_path });

    await browser.close();
    return output_path;
}



export async function generaPaginaFinale(opzioni, lavagna, EINK_CONFIG) {

    let outPath = await renderCartaAstraleToPngConBrowser(opzioni, lavagna, EINK_CONFIG);

    if (outPath === "__ERROR_SENTINEL__") {
        throw new Error("CartaAstraleCreaScena ha lanciato un errore");
    }

    if(EINK_CONFIG['b/n']) {

      const outfilename = "carta-astrale";
      const outPathBmp = path.join(__dirname, `../exports/${outfilename}.bmp`);

      pngToBmp24bit(outPath, outPathBmp);
      outPath = outPathBmp;

      console.log('✅ Immagine generata:', outPathBmp);
    }
    return outPath;
}

