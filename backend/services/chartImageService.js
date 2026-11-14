const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const net = require('net');
const http = require('http');
const express = require('express');

const {CartaAstraleRender} = require("../lib/charts/renderers/carta-astrale.renderer.js")

async function startServer() {
  let availablePort = 3210; // Porta di partenza
  const app = express();

  // Serve i file statici dalla cartella 'lib'
  const absolutePath = path.resolve(__dirname, '../lib');
  app.use(express.static(absolutePath));

  const tryListen = (port) => {
    return new Promise((resolve, reject) => {
      const server = app.listen(port, (err) => {
        if (err) {
          console.error(`Errore nell'avviare il server sulla porta ${port}:`, err);
          reject(new Error('Porta in uso'));
        } else {
          console.log(`Server in esecuzione su http://localhost:${port}`);
          resolve(server); // Server avviato correttamente
        }
      });
    });
  };

  // Prova ad avviare il server finché la porta è libera
  let serverProcess;
  while (!serverProcess) {
    try {
      serverProcess = await tryListen(availablePort); // Passa la porta da provare
    } catch (e) {
      console.log(`Tentativo con porta ${availablePort} fallito. Provo con porta ${availablePort + 1}.`);
      availablePort++;  // Incrementa la porta e riprova
    }
  }

  return { serverProcess, availablePort }; // Ritorna il server e la porta utilizzata
}

async function getChartImage() {

  const { serverProcess, availablePort } = await startServer(3210);
  console.log(`Porta disponibile trovata: ${availablePort}`);

  const browser = await puppeteer.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-webgl'],
  });
  const page = await browser.newPage();
  console.log("Aggiungendo Three.js dal server locale...");

  // Ascolta i log dal contesto della pagina
  page.on('console', (msg) => {
    console.log('LOG PAGINA:', msg.text());
  });

  page.on('pageerror', (err) => {
    console.error('ERRORE PAGINA:', err.message);
  });

  page.on('requestfailed', (req) => {
    console.error('RICHIESTA FALLITA:', req.url(), req.failure().errorText);
  });

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Chart Image</title>
      <style>
        body {
          margin: 0;
          overflow: hidden;
        }
        canvas {
          display: block;
        }
      </style>

      <script src="http://localhost:${availablePort}/three.min.js"></script>
      <!-- <script src="https://cdn.jsdelivr.net/npm/three@latest/build/three.min.js "></script>-->
    </head>
    <body>
      <script>


        console.log("Script avviato");
        const width = 800;
        const height = 600;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x87ceeb);

        const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        camera.position.z = 3.5;

        const renderer = new THREE.WebGLRenderer({
          alpha: true,    // transparent background
          antialias: true, // smooth edges
        });
        renderer.setSize(width, height);
        document.body.appendChild(renderer.domElement);


        //this.scene.background = new THREE.Color( 0x1f1a17 );
        scene.add(this.camera);




        try {
          renderer.render(scene, camera);
          console.log('Rendering completato.');
          window.imageData = renderer.domElement.toDataURL('image/png');
          console.log('Image data generata:', window.imageData ? 'Successo' : 'Fallimento');
        } catch (error) {
          console.error('Errore durante il rendering:', error.message);
        }
      </script>
    </body>
    </html>
  `;

  await page.setContent(htmlContent);
  console.log("Pagina pronta, aggiungo lo script");
  await page.waitForSelector('body'); // Aspetta che il body sia presente
  /*await page.addScriptTag({
    url: 'https://cdn.jsdelivr.net/npm/three@latest/build/three.min.js', // CDN come fallback
  //url: `http://localhost:${availablePort}/three.core.min.js`,  // Carica Three.js dal server locale
});*/
  console.log("Three.js aggiunto alla pagina.");

  var grafico = 'carta-astrale';
  var temaRender = {};
  var temaRenderTransiti = {};
  var temaRenderSinastria = {};
  var opzioni = {};

  var disegno = null;

  switch (grafico) {/*
    case 'elementi':
      disegno = ElementiRender.creaScena(temaRender,opzioni);
      break;

    case 'latitudini':
      disegno = LatitudiniRender.creaScena(temaRender,temaRenderTransiti,temaRenderSinastria,opzioni);
      break;

    case 'radionica':
      disegno = RadionicaRender.creaScena(temaRender,opzioni);
      break;

    case 'cosmocentrica':
      disegno = CosmocentricaRender.creaScena(temaRender,opzioni);
      break;

    case 'ore-planetarie':
      disegno = OrePlanetarieRender.creaScena(temaRender,opzioni);
      break;
*/
    case 'carta-astrale':
    default:
      console.log(CartaAstraleRender);
      disegno = CartaAstraleRender.creaScena(temaRender,temaRenderTransiti,temaRenderSinastria,opzioni);
      break;
  }

  console.log("Attendo imageData...");

  // Attendi che imageData venga generato
  const imageData = await page.evaluate(() => {
    return new Promise((resolve) => {
      const checkImageData = () => {
        if (window.imageData) {
          resolve(window.imageData);
        } else {
          setTimeout(checkImageData, 100); // Ripeti finché non è pronto
        }
      };
      checkImageData();
    });
  });

  if (!imageData) {
    console.error('Rendering fallito: imageData non è stato generato.');
    await browser.close();
    serverProcess.close();  // Ferma il server temporaneo
    return;
  }

  const base64Data = imageData.replace(/^data:image\/png;base64,/, '');
  const outputPath = path.join(__dirname, 'output.png');
  fs.writeFileSync(outputPath, base64Data, 'base64');

  console.log(`Immagine salvata come ${outputPath}`);

  await browser.close();
  serverProcess.close();  // Ferma il server temporaneo
}



module.exports = { getChartImage };
