'use client';

import { useEffect, useRef } from 'react';
import type { PersonaId } from '@/lib/personas';

interface ChatPixelBackdropProps {
  rgb: [number, number, number];
  personaId: PersonaId;
}

interface PixelSprite {
  frames: readonly (readonly string[])[];
}

interface DriftingEntity {
  col: number;
  row: number;
  baseVx: number;
  baseVy: number;
  vx: number;
  vy: number;
  wanderAngle: number;
  wanderSpeed: number;
  spriteIndex: number;
  energy: number;
  phase: number;
}

interface RippleWave {
  col: number;
  row: number;
  startTime: number;
  duration: number;
  maxRadius: number;
  strength: number;
  mode: 'radial' | 'scan';
}

interface BoxSpark {
  col: number;
  row: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
}

const GAP = 2;
const ATLAS_LEVELS = 16;
const STAMP_PAD = 8;
const POINTER_TRAIL_RADIUS = 2.4;
const POINTER_SPRITE_RADIUS = 7.5;
const CLICK_REPEL_RADIUS = 11;

// '#' = main LED cell, '@' = bright highlight LED cell, '.' = unlit cell
const PIXEL_SPRITES: readonly PixelSprite[] = [
  // Shapes
  {
    // Diamond
    frames: [
      [
        '...#...',
        '..#@#..',
        '.#...#.',
        '#@...@#',
        '.#...#.',
        '..#@#..',
        '...#...',
      ],
    ],
  },
  {
    // Plus cross
    frames: [
      [
        '..##..',
        '..##..',
        '##@@##',
        '##@@##',
        '..##..',
        '..##..',
      ],
    ],
  },
  {
    // Pixel star (twinkle)
    frames: [
      [
        '...#...',
        '...#...',
        '..#@#..',
        '##@@@##',
        '..#@#..',
        '...#...',
        '...#...',
      ],
      [
        '.#...#.',
        '...#...',
        '..@@@..',
        '.#@@@#.',
        '..@@@..',
        '...#...',
        '.#...#.',
      ],
    ],
  },
  {
    // Hollow square
    frames: [
      [
        '######',
        '#@@@@#',
        '#....#',
        '#....#',
        '#@@@@#',
        '######',
      ],
    ],
  },
  {
    // Heart
    frames: [
      [
        '.##.##.',
        '#@@#@@#',
        '#@####@',
        '#######',
        '.#####.',
        '..###..',
        '...#...',
      ],
    ],
  },
  {
    // Chevron
    frames: [
      [
        '..##..',
        '.#@@#.',
        '#....#',
        '..##..',
        '.#@@#.',
        '#....#',
      ],
    ],
  },

  // Objects
  {
    // Mini rocket (exhaust flicker)
    frames: [
      [
        '...#...',
        '..#@#..',
        '..###..',
        '.##@##.',
        '.#####.',
        '#.#.#.#',
        '..@.@..',
      ],
      [
        '...#...',
        '..#@#..',
        '..###..',
        '.##@##.',
        '.#####.',
        '#.#.#.#',
        '.@...@.',
      ],
    ],
  },
  {
    // Coffee cup (steam drift)
    frames: [
      [
        '.@..@..',
        '..@..@.',
        '.......',
        '#####..',
        '#@@@##.',
        '#####.#',
        '.####..',
      ],
      [
        '..@..@.',
        '.@..@..',
        '.......',
        '#####..',
        '#@@@##.',
        '#####.#',
        '.####..',
      ],
    ],
  },
  {
    // Lightning bolt
    frames: [
      [
        '...###.',
        '..##@..',
        '.##@...',
        '######.',
        '...@@#.',
        '..##...',
        '.##....',
      ],
    ],
  },
  {
    // Retro space invader (wiggle)
    frames: [
      [
        '..#...#..',
        '...#.#...',
        '..#####..',
        '.##@#@@#.',
        '#########',
        '#.#####.#',
        '#.#...#.#',
        '...##.##.',
      ],
      [
        '..#...#..',
        '#..#.#..#',
        '#.#####.#',
        '###@#@@##',
        '#########',
        '.#######.',
        '..#...#..',
        '.#.....#.',
      ],
    ],
  },
  {
    // Chat bubble
    frames: [
      [
        '.######.',
        '#......#',
        '#.@.@.@#',
        '#......#',
        '.######.',
        '..##....',
        '.#......',
      ],
    ],
  },
  {
    // Music note
    frames: [
      [
        '...####',
        '...#@@#',
        '...#...',
        '...#...',
        '.###...',
        '#@##...',
        '.###...',
      ],
    ],
  },

  // Pixel Emojis
  {
    // Smiley face (blinks)
    frames: [
      [
        '.#####.',
        '#.....#',
        '#.@.@.#',
        '#.....#',
        '#.#.#.#',
        '#..@..#',
        '.#####.',
      ],
      [
        '.#####.',
        '#.....#',
        '#.#.#.#',
        '#.....#',
        '#.#.#.#',
        '#..@..#',
        '.#####.',
      ],
    ],
  },
  {
    // Cool shades face
    frames: [
      [
        '.#####.',
        '#.....#',
        '#@@#@@#',
        '#@@#@@#',
        '#.....#',
        '#..@@.#',
        '.#####.',
      ],
    ],
  },
  {
    // Wink face
    frames: [
      [
        '.#####.',
        '#.....#',
        '#.@.##.',
        '#.....#',
        '#.#.#.#',
        '#..@..#',
        '.#####.',
      ],
    ],
  },
  {
    // Robot face
    frames: [
      [
        '...#...',
        '.#####.',
        '#@.#.@#',
        '#######',
        '#.@@@.#',
        '.#####.',
      ],
    ],
  },
  {
    // Alien face (2-frame)
    frames: [
      [
        '..###..',
        '.#####.',
        '#@@#@@#',
        '#######',
        '.#.#.#.',
        '..###..',
      ],
      [
        '..###..',
        '.#####.',
        '#.#.#.#',
        '#######',
        '.#@@@#.',
        '..###..',
      ],
    ],
  },
  {
    // Surprised face
    frames: [
      [
        '.#####.',
        '#.....#',
        '#.@.@.#',
        '#.....#',
        '#.###.#',
        '#.#@#.#',
        '.#####.',
      ],
    ],
  },
];

function clampChannel(v: number) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function toNeonRgb(r: number, g: number, b: number): [number, number, number] {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const spread = maxC - minC;

  // Lift neutral greys (like Noir Detective) into crisp icy neon blue-silver
  if (spread < 36) {
    return [145, 202, 255];
  }

  const avg = (r + g + b) / 3;
  const boost = 1.28;
  const nr = clampChannel(avg + (r - avg) * boost + 10);
  const ng = clampChannel(avg + (g - avg) * boost + 10);
  const nb = clampChannel(avg + (b - avg) * boost + 10);
  return [nr, ng, nb];
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const r = Math.min(radius, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createEntities(cols: number, rows: number): DriftingEntity[] {
  const count = Math.max(5, Math.min(10, Math.floor((cols * rows) / 300)));
  const entities: DriftingEntity[] = [];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.3 + Math.random() * 1.5;
    const baseVx = Math.cos(angle) * speed;
    const baseVy = Math.sin(angle) * speed;

    entities.push({
      col: Math.random() * Math.max(1, cols),
      row: Math.random() * Math.max(1, rows),
      baseVx,
      baseVy,
      vx: baseVx,
      vy: baseVy,
      wanderAngle: angle,
      wanderSpeed: (Math.random() - 0.5) * 0.4,
      spriteIndex: (i * 2 + Math.floor(Math.random() * 3)) % PIXEL_SPRITES.length,
      energy: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  return entities;
}

function rasterizeEntity(
  targetGrid: Float32Array,
  cols: number,
  rows: number,
  entity: DriftingEntity,
  frameIndex: number
) {
  const sprite = PIXEL_SPRITES[entity.spriteIndex];
  const frame = sprite.frames[frameIndex % sprite.frames.length];
  const spriteRows = frame.length;
  const spriteCols = frame[0]?.length ?? 0;

  const startCol = Math.round(entity.col) - Math.floor(spriteCols / 2);
  const startRow = Math.round(entity.row) - Math.floor(spriteRows / 2);

  const mainVal = Math.min(0.9, 0.26 + entity.energy * 0.64);
  const hiVal = Math.min(1, 0.42 + entity.energy * 0.58);

  for (let sr = 0; sr < spriteRows; sr++) {
    const gr = startRow + sr;
    if (gr < 0 || gr >= rows) continue;
    const line = frame[sr];
    const rowOffset = gr * cols;
    for (let sc = 0; sc < spriteCols; sc++) {
      const ch = line[sc];
      if (ch === '.') continue;
      const gc = startCol + sc;
      if (gc < 0 || gc >= cols) continue;
      const idx = rowOffset + gc;
      const val = ch === '@' ? hiVal : mainVal;
      if (val > targetGrid[idx]) {
        targetGrid[idx] = val;
      }
    }
  }
}

export function ChatPixelBackdrop({ rgb, personaId }: ChatPixelBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRgbRef = useRef<[number, number, number]>(rgb);
  const currentRgbRef = useRef<[number, number, number]>([rgb[0], rgb[1], rgb[2]]);
  const ripplesRef = useRef<RippleWave[]>([]);
  const gridDimsRef = useRef<{ cols: number; rows: number }>({ cols: 40, rows: 30 });
  const mountedPersonaRef = useRef<PersonaId | null>(null);

  useEffect(() => {
    targetRgbRef.current = rgb;
  }, [rgb]);

  useEffect(() => {
    if (mountedPersonaRef.current === null) {
      mountedPersonaRef.current = personaId;
      return;
    }
    if (mountedPersonaRef.current !== personaId) {
      mountedPersonaRef.current = personaId;
      const { cols, rows } = gridDimsRef.current;
      ripplesRef.current.push({
        col: 0,
        row: 0,
        startTime: performance.now(),
        duration: 0.85,
        maxRadius: cols + rows,
        strength: 0.78,
        mode: 'scan',
      });
      if (ripplesRef.current.length > 5) {
        ripplesRef.current.shift();
      }
    }
  }, [personaId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const baseCanvas = document.createElement('canvas');
    const baseCtx = baseCanvas.getContext('2d');
    const atlasCanvas = document.createElement('canvas');
    const atlasCtx = atlasCanvas.getContext('2d');
    const vignetteCanvas = document.createElement('canvas');
    const vignetteCtx = vignetteCanvas.getContext('2d');

    let width = 0;
    let height = 0;
    let dpr = 1;
    let pitch = 18;
    let boxSize = 16;
    let cornerRx = 3;
    let stampSize = boxSize + STAMP_PAD * 2;
    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;

    let targetGrid = new Float32Array(0);
    let displayGrid = new Float32Array(0);
    let interactGrid = new Float32Array(0);
    let entities: DriftingEntity[] = [];
    let sparks: BoxSpark[] = [];
    let lastAtlasRgb: [number, number, number] = [-1, -1, -1];

    const pointer = {
      col: -999,
      row: -999,
      vx: 0,
      vy: 0,
      active: false,
      lastMoveTime: 0,
    };

    const rebuildAtlas = (nr: number, ng: number, nb: number) => {
      if (!atlasCtx) return;
      if (
        lastAtlasRgb[0] === nr &&
        lastAtlasRgb[1] === ng &&
        lastAtlasRgb[2] === nb
      ) {
        return;
      }
      lastAtlasRgb = [nr, ng, nb];

      atlasCanvas.width = ATLAS_LEVELS * stampSize * dpr;
      atlasCanvas.height = stampSize * dpr;
      atlasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      atlasCtx.clearRect(0, 0, ATLAS_LEVELS * stampSize, stampSize);

      const hotR = clampChannel(nr + (255 - nr) * 0.65);
      const hotG = clampChannel(ng + (255 - ng) * 0.65);
      const hotB = clampChannel(nb + (255 - nb) * 0.65);

      const edgeR = clampChannel(nr * 0.72);
      const edgeG = clampChannel(ng * 0.72);
      const edgeB = clampChannel(nb * 0.72);

      for (let level = 1; level <= ATLAS_LEVELS; level++) {
        const t = level / ATLAS_LEVELS;
        const ox = (level - 1) * stampSize;
        const bx = ox + STAMP_PAD;
        const by = STAMP_PAD;
        const cx = ox + stampSize * 0.5;
        const cy = stampSize * 0.5;

        // 1. Outer Neon Halo
        const haloRadius = boxSize * 0.5 + STAMP_PAD * (0.45 + t * 0.55);
        const haloAlpha = 0.08 + t * 0.34;
        const haloGrad = atlasCtx.createRadialGradient(cx, cy, 0, cx, cy, haloRadius);
        haloGrad.addColorStop(0, `rgba(${nr}, ${ng}, ${nb}, ${haloAlpha.toFixed(3)})`);
        haloGrad.addColorStop(
          0.52,
          `rgba(${nr}, ${ng}, ${nb}, ${(haloAlpha * 0.35).toFixed(3)})`
        );
        haloGrad.addColorStop(1, `rgba(${nr}, ${ng}, ${nb}, 0)`);
        atlasCtx.fillStyle = haloGrad;
        atlasCtx.fillRect(ox, 0, stampSize, stampSize);

        // 2. Neon LED Lens Body
        const coreMix = 0.15 + t * 0.65;
        const cR = clampChannel(nr + (255 - nr) * coreMix);
        const cG = clampChannel(ng + (255 - ng) * coreMix);
        const cB = clampChannel(nb + (255 - nb) * coreMix);
        const bodyAlpha = 0.18 + t * 0.78;

        const lensGrad = atlasCtx.createRadialGradient(
          cx,
          cy,
          0,
          cx,
          cy,
          boxSize * 0.74
        );
        lensGrad.addColorStop(0, `rgba(${cR}, ${cG}, ${cB}, ${bodyAlpha.toFixed(3)})`);
        lensGrad.addColorStop(
          0.58,
          `rgba(${nr}, ${ng}, ${nb}, ${(bodyAlpha * 0.92).toFixed(3)})`
        );
        lensGrad.addColorStop(
          1,
          `rgba(${edgeR}, ${edgeG}, ${edgeB}, ${(bodyAlpha * 0.76).toFixed(3)})`
        );

        traceRoundedRect(atlasCtx, bx, by, boxSize, boxSize, cornerRx);
        atlasCtx.fillStyle = lensGrad;
        atlasCtx.fill();

        // 3. Glowing Neon Rim
        traceRoundedRect(
          atlasCtx,
          bx + 0.5,
          by + 0.5,
          boxSize - 1,
          boxSize - 1,
          Math.max(1, cornerRx - 0.5)
        );
        atlasCtx.strokeStyle = `rgba(${hotR}, ${hotG}, ${hotB}, ${(0.22 + t * 0.68).toFixed(3)})`;
        atlasCtx.lineWidth = 1;
        atlasCtx.stroke();

        // 4. Glass Specular Bar
        atlasCtx.fillStyle = `rgba(255, 255, 255, ${(0.14 + t * 0.34).toFixed(3)})`;
        atlasCtx.fillRect(bx + 2.5, by + 1.5, Math.max(2, boxSize - 5), 1);

        // 5. Inner Neon Diode Filament Core (medium/high levels)
        if (t >= 0.35) {
          const coreSize = Math.max(2, Math.round(boxSize * 0.34));
          const coreOffset = Math.round((boxSize - coreSize) * 0.5);
          const fMix = Math.min(0.92, 0.45 + t * 0.45);
          const fR = clampChannel(nr + (255 - nr) * fMix);
          const fG = clampChannel(ng + (255 - ng) * fMix);
          const fB = clampChannel(nb + (255 - nb) * fMix);

          traceRoundedRect(
            atlasCtx,
            bx + coreOffset,
            by + coreOffset,
            coreSize,
            coreSize,
            1
          );
          atlasCtx.fillStyle = `rgba(${fR}, ${fG}, ${fB}, ${(0.45 + t * 0.5).toFixed(3)})`;
          atlasCtx.fill();
        }
      }
    };

    const rebuildScene = () => {
      const host = canvas.parentElement ?? canvas;
      const rect = host.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height) return;

      width = nextWidth;
      height = nextHeight;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      pitch = width >= 768 ? 18 : 14;
      boxSize = pitch - GAP;
      cornerRx = width >= 768 ? 3 : 2.5;
      stampSize = boxSize + STAMP_PAD * 2;

      cols = Math.max(1, Math.ceil(width / pitch));
      rows = Math.max(1, Math.ceil(height / pitch));
      gridDimsRef.current = { cols, rows };

      const gridPixelW = cols * pitch - GAP;
      const gridPixelH = rows * pitch - GAP;
      offsetX = Math.round((width - gridPixelW) / 2);
      offsetY = Math.round((height - gridPixelH) / 2);

      // Pre-render recessed arcade LED tile wall
      baseCanvas.width = Math.round(width * dpr);
      baseCanvas.height = Math.round(height * dpr);
      if (baseCtx) {
        baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        baseCtx.clearRect(0, 0, width, height);

        const diodeSize = Math.max(2, Math.round(boxSize * 0.28));
        const diodeOffset = Math.round((boxSize - diodeSize) * 0.5);

        for (let row = 0; row < rows; row++) {
          const by = offsetY + row * pitch;
          for (let col = 0; col < cols; col++) {
            const bx = offsetX + col * pitch;

            const tileGrad = baseCtx.createLinearGradient(bx, by, bx, by + boxSize);
            tileGrad.addColorStop(0, '#101016');
            tileGrad.addColorStop(1, '#09090d');

            traceRoundedRect(baseCtx, bx, by, boxSize, boxSize, cornerRx);
            baseCtx.fillStyle = tileGrad;
            baseCtx.fill();

            baseCtx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            baseCtx.lineWidth = 1;
            traceRoundedRect(
              baseCtx,
              bx + 0.5,
              by + 0.5,
              boxSize - 1,
              boxSize - 1,
              Math.max(1, cornerRx - 0.5)
            );
            baseCtx.stroke();

            // Top inner bevel highlight
            baseCtx.fillStyle = 'rgba(255, 255, 255, 0.038)';
            baseCtx.fillRect(
              bx + cornerRx,
              by + 1,
              Math.max(2, boxSize - cornerRx * 2),
              1
            );

            // Recessed unlit center diode
            baseCtx.fillStyle = 'rgba(255, 255, 255, 0.028)';
            baseCtx.fillRect(
              bx + diodeOffset,
              by + diodeOffset,
              diodeSize,
              diodeSize
            );
          }
        }
      }

      // Pre-render subtle outer perimeter vignette
      vignetteCanvas.width = Math.round(width * dpr);
      vignetteCanvas.height = Math.round(height * dpr);
      if (vignetteCtx) {
        vignetteCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        vignetteCtx.clearRect(0, 0, width, height);
        const vig = vignetteCtx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.34,
          width * 0.5,
          height * 0.5,
          Math.hypot(width, height) * 0.56
        );
        vig.addColorStop(0, 'rgba(9, 9, 11, 0)');
        vig.addColorStop(1, 'rgba(9, 9, 11, 0.55)');
        vignetteCtx.fillStyle = vig;
        vignetteCtx.fillRect(0, 0, width, height);
      }

      // Force atlas rebuild for new tile size/DPR
      lastAtlasRgb = [-1, -1, -1];

      const cellCount = cols * rows;
      targetGrid = new Float32Array(cellCount);
      displayGrid = new Float32Array(cellCount);
      interactGrid = new Float32Array(cellCount);
      entities = createEntities(cols, rows);
    };

    const stampLitBoxes = (grid: Float32Array) => {
      const srcSize = stampSize * dpr;
      ctx.globalCompositeOperation = 'lighter';
      for (let row = 0; row < rows; row++) {
        const dy = offsetY + row * pitch - STAMP_PAD;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          const v = grid[rowOffset + col];
          if (v <= 0.03) continue;
          const level = Math.max(
            1,
            Math.min(ATLAS_LEVELS, Math.round(Math.min(1, v) * ATLAS_LEVELS))
          );
          const sx = (level - 1) * srcSize;
          const dx = offsetX + col * pitch - STAMP_PAD;
          ctx.drawImage(
            atlasCanvas,
            sx,
            0,
            srcSize,
            srcSize,
            dx,
            dy,
            stampSize,
            stampSize
          );
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    const drawStaticFrame = () => {
      const [tr, tg, tb] = targetRgbRef.current;
      const [nr, ng, nb] = toNeonRgb(tr, tg, tb);
      rebuildAtlas(nr, ng, nb);

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(baseCanvas, 0, 0, width, height);

      targetGrid.fill(0);
      for (let i = 0; i < entities.length; i++) {
        rasterizeEntity(targetGrid, cols, rows, entities[i], 0);
      }

      stampLitBoxes(targetGrid);
      ctx.drawImage(vignetteCanvas, 0, 0, width, height);
    };

    rebuildScene();

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId: number | null = null;
    let lastNow = performance.now();

    const toGridCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      if (lx < 0 || lx > width || ly < 0 || ly > height) return null;
      return {
        col: (lx - offsetX - boxSize * 0.5) / pitch,
        row: (ly - offsetY - boxSize * 0.5) / pitch,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const coords = toGridCoords(e.clientX, e.clientY);
      if (!coords) {
        pointer.active = false;
        return;
      }

      const now = performance.now();
      const dtMove = Math.max(0.008, (now - pointer.lastMoveTime) / 1000);
      if (pointer.active && dtMove < 0.25) {
        pointer.vx = Math.max(-55, Math.min(55, (coords.col - pointer.col) / dtMove));
        pointer.vy = Math.max(-55, Math.min(55, (coords.row - pointer.row) / dtMove));
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }

      pointer.col = coords.col;
      pointer.row = coords.row;
      pointer.active = true;
      pointer.lastMoveTime = now;
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (motionQuery.matches) return;
      const coords = toGridCoords(e.clientX, e.clientY);
      if (!coords) return;

      ripplesRef.current.push({
        col: coords.col,
        row: coords.row,
        startTime: performance.now(),
        duration: 0.72,
        maxRadius: 15,
        strength: 0.94,
        mode: 'radial',
      });
      if (ripplesRef.current.length > 5) {
        ripplesRef.current.shift();
      }

      // Push nearby sprites outward & spike neon energy
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        const dc = entity.col - coords.col;
        const dr = entity.row - coords.row;
        const dist = Math.hypot(dc, dr);
        if (dist < CLICK_REPEL_RADIUS) {
          const factor = 1 - dist / CLICK_REPEL_RADIUS;
          const nc = dist > 0.2 ? dc / dist : Math.cos(entity.phase);
          const nr = dist > 0.2 ? dr / dist : Math.sin(entity.phase);
          const impulse = 9 + factor * 13;
          entity.vx += nc * impulse;
          entity.vy += nr * impulse;
          entity.energy = 1;
        }
      }

      // Spawn 8 arcade spark particles lighting individual LED boxes
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
        const speed = 7 + Math.random() * 11;
        sparks.push({
          col: coords.col,
          row: coords.row,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          lifetime: 0.42 + Math.random() * 0.16,
        });
      }
      if (sparks.length > 40) {
        sparks = sparks.slice(-40);
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || motionQuery.matches) return;

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const timeSec = now / 1000;

      // Smoothly lerp base RGB & boost to vibrant neon RGB
      const cur = currentRgbRef.current;
      const tgt = targetRgbRef.current;
      const colorFactor = 1 - Math.exp(-dt * 6);
      cur[0] += (tgt[0] - cur[0]) * colorFactor;
      cur[1] += (tgt[1] - cur[1]) * colorFactor;
      cur[2] += (tgt[2] - cur[2]) * colorFactor;

      const [nr, ng, nb] = toNeonRgb(cur[0], cur[1], cur[2]);
      rebuildAtlas(nr, ng, nb);

      const activeRipples = ripplesRef.current.filter(
        (rip) => (now - rip.startTime) / 1000 < rip.duration
      );
      ripplesRef.current = activeRipples;

      // Decay interaction buffer & pointer swipe velocity
      const interactDecay = Math.exp(-dt * 3.6);
      for (let i = 0; i < interactGrid.length; i++) {
        interactGrid[i] *= interactDecay;
      }
      pointer.vx *= Math.exp(-dt * 8);
      pointer.vy *= Math.exp(-dt * 8);

      const isPointerRecent = pointer.active && now - pointer.lastMoveTime < 2000;

      // Mouse hover per-box neon trail
      if (isPointerRecent) {
        const minCol = Math.max(0, Math.floor(pointer.col - POINTER_TRAIL_RADIUS));
        const maxCol = Math.min(cols - 1, Math.ceil(pointer.col + POINTER_TRAIL_RADIUS));
        const minRow = Math.max(0, Math.floor(pointer.row - POINTER_TRAIL_RADIUS));
        const maxRow = Math.min(rows - 1, Math.ceil(pointer.row + POINTER_TRAIL_RADIUS));
        const rSq = POINTER_TRAIL_RADIUS * POINTER_TRAIL_RADIUS;

        for (let row = minRow; row <= maxRow; row++) {
          const dr = row - pointer.row;
          const rowOffset = row * cols;
          for (let col = minCol; col <= maxCol; col++) {
            const dc = col - pointer.col;
            const distSq = dc * dc + dr * dr;
            if (distSq <= rSq) {
              const norm = 1 - distSq / rSq;
              const boost = Math.min(0.95, 0.24 + norm * norm * 0.71);
              const idx = rowOffset + col;
              if (boost > interactGrid[idx]) {
                interactGrid[idx] = boost;
              }
            }
          }
        }
      }

      // Click & persona-switch quantized LED ripples
      for (let i = 0; i < activeRipples.length; i++) {
        const rip = activeRipples[i];
        const p = (now - rip.startTime) / 1000 / rip.duration;
        const radius = p * rip.maxRadius;
        const fade = (1 - p) * rip.strength;
        const band = 2.6;

        if (rip.mode === 'scan') {
          for (let row = 0; row < rows; row++) {
            const rowOffset = row * cols;
            for (let col = 0; col < cols; col++) {
              const delta = Math.abs(col + row - radius);
              if (delta < band) {
                const val = Math.exp(-(delta * delta) / 1.8) * fade;
                const idx = rowOffset + col;
                if (val > interactGrid[idx]) {
                  interactGrid[idx] = val;
                }
              }
            }
          }
        } else {
          const minCol = Math.max(0, Math.floor(rip.col - radius - band));
          const maxCol = Math.min(cols - 1, Math.ceil(rip.col + radius + band));
          const minRow = Math.max(0, Math.floor(rip.row - radius - band));
          const maxRow = Math.min(rows - 1, Math.ceil(rip.row + radius + band));

          for (let row = minRow; row <= maxRow; row++) {
            const dr = row - rip.row;
            const rowOffset = row * cols;
            for (let col = minCol; col <= maxCol; col++) {
              const dist = Math.hypot(col - rip.col, dr);
              const delta = Math.abs(dist - radius);
              if (delta < band) {
                const val = Math.exp(-(delta * delta) / 1.6) * fade;
                const idx = rowOffset + col;
                if (val > interactGrid[idx]) {
                  interactGrid[idx] = val;
                }
              }
            }
          }
        }
      }

      // Click spark particles lighting individual LED boxes
      if (sparks.length > 0) {
        const sparkDamping = Math.exp(-dt * 4.5);
        const remaining: BoxSpark[] = [];

        for (let i = 0; i < sparks.length; i++) {
          const spark = sparks[i];
          spark.age += dt;
          if (spark.age >= spark.lifetime) continue;

          spark.vx *= sparkDamping;
          spark.vy *= sparkDamping;
          spark.col += spark.vx * dt;
          spark.row += spark.vy * dt;

          const gc = Math.round(spark.col);
          const gr = Math.round(spark.row);
          if (gc >= 0 && gc < cols && gr >= 0 && gr < rows) {
            const val = (1 - spark.age / spark.lifetime) * 0.96;
            const idx = gr * cols + gc;
            if (val > interactGrid[idx]) {
              interactGrid[idx] = val;
            }
          }

          remaining.push(spark);
        }
        sparks = remaining;
      }

      targetGrid.set(interactGrid);

      // Sparse subtle ambient arcade neon twinkle (~1.5% of cells)
      for (let row = 0; row < rows; row++) {
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          const hash = ((col * 73856093) ^ (row * 19349663)) & 63;
          if (hash === 0) {
            const wave = Math.sin(timeSec * 1.15 + col * 0.9 + row * 1.3);
            if (wave > 0) {
              const pulse = 0.08 + wave * 0.06;
              const idx = rowOffset + col;
              if (pulse > targetGrid[idx]) {
                targetGrid[idx] = pulse;
              }
            }
          }
        }
      }

      // Update drifting shapes, objects & emojis in box coordinates
      const margin = 6;
      const velRecover = 1 - Math.exp(-dt * 2.5);
      const energyDecay = Math.exp(-dt * 3.0);
      const spriteRadiusSq = POINTER_SPRITE_RADIUS * POINTER_SPRITE_RADIUS;

      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];

        // Organic wander
        entity.wanderAngle += entity.wanderSpeed * dt;
        const baseSpeed = Math.hypot(entity.baseVx, entity.baseVy);
        entity.baseVx = Math.cos(entity.wanderAngle) * baseSpeed;
        entity.baseVy = Math.sin(entity.wanderAngle) * baseSpeed;

        // Soft separation (~9.5 boxes) so neon sprites stay crisp & distinct
        for (let j = i + 1; j < entities.length; j++) {
          const other = entities[j];
          const sc = entity.col - other.col;
          const sr = entity.row - other.row;
          const sDistSq = sc * sc + sr * sr;
          if (sDistSq > 0.04 && sDistSq < 90.25) {
            const sDist = Math.sqrt(sDistSq);
            const push = ((9.5 - sDist) / 9.5) * 1.5 * dt;
            const nx = sc / sDist;
            const ny = sr / sDist;
            entity.vx += nx * push;
            entity.vy += ny * push;
            other.vx -= nx * push;
            other.vy -= ny * push;
          }
        }

        // Mouse hover repel + swipe flick + neon boost
        if (isPointerRecent) {
          const dc = entity.col - pointer.col;
          const dr = entity.row - pointer.row;
          const distSq = dc * dc + dr * dr;
          if (distSq < spriteRadiusSq) {
            const dist = Math.sqrt(distSq);
            const norm = 1 - dist / POINTER_SPRITE_RADIUS;
            const nc = dist > 0.2 ? dc / dist : Math.cos(entity.phase);
            const nr = dist > 0.2 ? dr / dist : Math.sin(entity.phase);

            const repelAccel = norm * 20;
            entity.vx += (nc * repelAccel + pointer.vx * 0.12 * norm) * dt;
            entity.vy += (nr * repelAccel + pointer.vy * 0.12 * norm) * dt;
            entity.energy = Math.min(1, Math.max(entity.energy, norm * 1.15));
          }
        }

        entity.vx += (entity.baseVx - entity.vx) * velRecover;
        entity.vy += (entity.baseVy - entity.vy) * velRecover;
        entity.energy *= energyDecay;

        entity.col += entity.vx * dt;
        entity.row += entity.vy * dt;

        if (entity.col < -margin) entity.col = cols + margin;
        else if (entity.col > cols + margin) entity.col = -margin;
        if (entity.row < -margin) entity.row = rows + margin;
        else if (entity.row > rows + margin) entity.row = -margin;

        const frameIdx = Math.floor(timeSec * 1.5 + entity.phase) % 2;
        rasterizeEntity(targetGrid, cols, rows, entity, frameIdx);
      }

      // LED phosphor attack & decay per box
      const attackFactor = 1 - Math.exp(-dt * 26);
      const decayFactor = Math.exp(-dt * 5.2);
      const cellCount = cols * rows;

      for (let i = 0; i < cellCount; i++) {
        const tv = targetGrid[i];
        const dv = displayGrid[i];
        if (tv > dv) {
          displayGrid[i] = dv + (tv - dv) * attackFactor;
        } else {
          displayGrid[i] = Math.max(tv, dv * decayFactor);
        }
      }

      // Render: recessed hardware wall -> additive neon LED stamp atlas -> perimeter vignette
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(baseCanvas, 0, 0, width, height);
      stampLitBoxes(displayGrid);
      ctx.drawImage(vignetteCanvas, 0, 0, width, height);

      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (motionQuery.matches) {
        drawStaticFrame();
        return;
      }
      if (!document.hidden) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      rebuildScene();
      if (motionQuery.matches) {
        drawStaticFrame();
      }
    });
    resizeObserver.observe(canvas.parentElement ?? canvas);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', syncLoop);
    motionQuery.addEventListener('change', syncLoop);

    syncLoop();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', syncLoop);
      motionQuery.removeEventListener('change', syncLoop);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
