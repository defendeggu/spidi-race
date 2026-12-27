import * as THREE from 'three';

/** Procedural canvas textures (no downloads; CC0 texture packs follow in M4). */

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

/** Tiny deterministic random numbers for textures. */
function prng(seed: number) {
  let a = seed;
  return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Groomed snow: grains and small lumps (the corduroy grooves are in snowMaterial.ts). */
export function grooveTexture() {
  const r = prng(7);
  const c = canvas(256, 256, (g) => {
    g.fillStyle = '#f3f7fd';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(170, 190, 225, 0.25)' : 'rgba(255, 255, 255, 0.9)';
      g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 3);
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Untouched snow beside the piste: soft noise. */
export function snowTexture() {
  const r = prng(11);
  const c = canvas(256, 256, (g) => {
    g.fillStyle = '#f7faff';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const s = 2 + r() * 10;
      g.fillStyle = `rgba(${180 + r() * 40}, ${200 + r() * 30}, 240, ${0.05 + r() * 0.08})`;
      g.beginPath();
      g.arc(r() * 256, r() * 256, s, 0, Math.PI * 2);
      g.fill();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Safety net: orange mesh with transparent holes (used with alphaTest). */
export function netTexture() {
  const c = canvas(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = '#ff5a1f';
    g.lineWidth = 3;
    for (let i = -64; i < 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 64, 64);
      g.moveTo(i + 64, 0);
      g.lineTo(i, 64);
      g.stroke();
    }
    g.fillStyle = '#ff5a1f';
    g.fillRect(0, 0, 64, 5);
  });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Banner of the start and finish arch. */
export function bannerTexture(text: string, bg: string) {
  const c = canvas(512, 96, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#fff';
    g.fillRect(0, 6, 512, 4);
    g.fillRect(0, 86, 512, 4);
    g.font = 'italic 900 62px Arial Black, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // long names are set narrower
    g.fillText(text, 256, 50, 480);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Wall of natural stone; one tile is 4 × 4 m (coordinates in metres). */
export function stoneTexture() {
  const c = canvas(256, 256, (g) => {
    const r = prng(77);
    g.fillStyle = '#54565a';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++)
      for (let x = row % 2 ? -18 : 0; x < 256; ) {
        const w = 26 + r() * 26, v = 105 + r() * 60;
        g.fillStyle = `rgb(${v | 0},${v | 0},${(v * 0.97) | 0})`;
        g.beginPath();
        g.roundRect(x + 1.5, row * 32 + 1.5 + r() * 2, w - 3, 27 + r() * 2, 5);
        g.fill();
        x += w;
      }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 4, 1 / 4);
  return t;
}

/** Gate flag panel: coloured cloth with a white seam and a darker fold. */
export function flagTexture(color: string) {
  const c = canvas(64, 64, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(0, 0, 64, 5);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(30, 5, 4, 59);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

