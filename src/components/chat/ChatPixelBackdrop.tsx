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

function createEntities(cols: number, rows: number): DriftingEntity[] {
  const count = Math.max(5, Math.min(12, Math.floor((cols * rows) / 360)));
  const entities: DriftingEntity[] = [];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.4 + Math.random() * 1.6;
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
      wanderSpeed: (Math.random() - 0.5) * 0.42,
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

  const mainVal = Math.min(0.85, 0.21 + entity.energy * 0.64);
  const hiVal = Math.min(1, 0.34 + entity.energy * 0.66);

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

function drawLitBox(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  boxSize: number,
  v: number,
  r: number,
  g: number,
  b: number
) {
  const clamped = Math.min(1, v);

  if (clamped <= 0.45) {
    const alpha = 0.14 + clamped * 0.72;
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fillRect(bx, by, boxSize, boxSize);

    if (boxSize > 6) {
      const innerAlpha = Math.min(0.85, alpha * 1.25);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${innerAlpha.toFixed(3)})`;
      ctx.fillRect(bx + 2, by + 2, boxSize - 4, boxSize - 4);
    }
    return;
  }

  const hot = (clamped - 0.45) / 0.55;
  const mix = Math.min(0.72, hot * 0.72);
  const dr = Math.round(r + (255 - r) * mix);
  const dg = Math.round(g + (255 - g) * mix);
  const db = Math.round(b + (255 - b) * mix);

  if (clamped > 0.55) {
    ctx.shadowBlur = ((clamped - 0.55) / 0.45) * 10;
    ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${(clamped * 0.85).toFixed(3)})`;
  } else {
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${(0.45 + clamped * 0.52).toFixed(3)})`;
  ctx.fillRect(bx, by, boxSize, boxSize);

  // Crisp bright inner diode core
  ctx.shadowBlur = 0;
  if (boxSize > 6) {
    const coreMix = Math.min(0.9, 0.35 + hot * 0.55);
    const cr = Math.round(r + (255 - r) * coreMix);
    const cg = Math.round(g + (255 - g) * coreMix);
    const cb = Math.round(b + (255 - b) * coreMix);
    ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, 0.92)`;
    ctx.fillRect(bx + 3, by + 3, Math.max(2, boxSize - 6), Math.max(2, boxSize - 6));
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
        strength: 0.72,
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

    let width = 0;
    let height = 0;
    let pitch = 16;
    let boxSize = 14;
    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;

    let targetGrid = new Float32Array(0);
    let displayGrid = new Float32Array(0);
    let interactGrid = new Float32Array(0);
    let entities: DriftingEntity[] = [];
    let sparks: BoxSpark[] = [];

    const pointer = {
      col: -999,
      row: -999,
      vx: 0,
      vy: 0,
      active: false,
      lastMoveTime: 0,
    };

    const rebuildScene = () => {
      const host = canvas.parentElement ?? canvas;
      const rect = host.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height) return;

      width = nextWidth;
      height = nextHeight;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      pitch = width >= 768 ? 16 : 14;
      boxSize = pitch - GAP;
      cols = Math.max(1, Math.ceil(width / pitch));
      rows = Math.max(1, Math.ceil(height / pitch));
      gridDimsRef.current = { cols, rows };

      const gridPixelW = cols * pitch - GAP;
      const gridPixelH = rows * pitch - GAP;
      offsetX = Math.round((width - gridPixelW) / 2);
      offsetY = Math.round((height - gridPixelH) / 2);

      // Pre-render the recessed adjacent LED tile wall offscreen
      baseCanvas.width = Math.round(width * dpr);
      baseCanvas.height = Math.round(height * dpr);
      if (baseCtx) {
        baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        baseCtx.clearRect(0, 0, width, height);
        baseCtx.fillStyle = 'rgba(255, 255, 255, 0.026)';
        baseCtx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
        baseCtx.lineWidth = 1;

        for (let row = 0; row < rows; row++) {
          const by = offsetY + row * pitch;
          for (let col = 0; col < cols; col++) {
            const bx = offsetX + col * pitch;
            baseCtx.fillRect(bx, by, boxSize, boxSize);
            baseCtx.strokeRect(bx + 0.5, by + 0.5, boxSize - 1, boxSize - 1);
          }
        }
      }

      const cellCount = cols * rows;
      targetGrid = new Float32Array(cellCount);
      displayGrid = new Float32Array(cellCount);
      interactGrid = new Float32Array(cellCount);
      entities = createEntities(cols, rows);
    };

    const drawStaticFrame = () => {
      const [tr, tg, tb] = targetRgbRef.current;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(baseCanvas, 0, 0, width, height);

      targetGrid.fill(0);
      for (let i = 0; i < entities.length; i++) {
        rasterizeEntity(targetGrid, cols, rows, entities[i], 0);
      }

      for (let row = 0; row < rows; row++) {
        const by = offsetY + row * pitch;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          const v = targetGrid[rowOffset + col];
          if (v <= 0.02) continue;
          const bx = offsetX + col * pitch;
          drawLitBox(ctx, bx, by, boxSize, v, tr, tg, tb);
        }
      }
      ctx.shadowBlur = 0;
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
        strength: 0.92,
        mode: 'radial',
      });
      if (ripplesRef.current.length > 5) {
        ripplesRef.current.shift();
      }

      // Push nearby sprites outward & light them up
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

      // Smoothly lerp LED color toward active persona
      const cur = currentRgbRef.current;
      const tgt = targetRgbRef.current;
      const colorFactor = 1 - Math.exp(-dt * 6);
      cur[0] += (tgt[0] - cur[0]) * colorFactor;
      cur[1] += (tgt[1] - cur[1]) * colorFactor;
      cur[2] += (tgt[2] - cur[2]) * colorFactor;

      const r = Math.round(cur[0]);
      const g = Math.round(cur[1]);
      const b = Math.round(cur[2]);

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

      // Mouse hover per-box LED trail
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
              const boost = Math.min(0.92, 0.22 + norm * norm * 0.7);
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
            const val = (1 - spark.age / spark.lifetime) * 0.95;
            const idx = gr * cols + gc;
            if (val > interactGrid[idx]) {
              interactGrid[idx] = val;
            }
          }

          remaining.push(spark);
        }
        sparks = remaining;
      }

      // Update drifting shapes, objects & emojis in box coordinates
      const margin = 6;
      const velRecover = 1 - Math.exp(-dt * 2.5);
      const energyDecay = Math.exp(-dt * 3.0);
      const spriteRadiusSq = POINTER_SPRITE_RADIUS * POINTER_SPRITE_RADIUS;

      targetGrid.set(interactGrid);

      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];

        // Organic wander
        entity.wanderAngle += entity.wanderSpeed * dt;
        const baseSpeed = Math.hypot(entity.baseVx, entity.baseVy);
        entity.baseVx = Math.cos(entity.wanderAngle) * baseSpeed;
        entity.baseVy = Math.sin(entity.wanderAngle) * baseSpeed;

        // Soft separation so drifting sprites remain readable
        for (let j = i + 1; j < entities.length; j++) {
          const other = entities[j];
          const sc = entity.col - other.col;
          const sr = entity.row - other.row;
          const sDistSq = sc * sc + sr * sr;
          if (sDistSq > 0.04 && sDistSq < 100) {
            const sDist = Math.sqrt(sDistSq);
            const push = ((10 - sDist) / 10) * 1.4 * dt;
            const nx = sc / sDist;
            const ny = sr / sDist;
            entity.vx += nx * push;
            entity.vy += ny * push;
            other.vx -= nx * push;
            other.vy -= ny * push;
          }
        }

        // Mouse hover repel + swipe flick + excite LED intensity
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

      // Render: blit recessed tile wall + draw lit persona-colored LED boxes
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(baseCanvas, 0, 0, width, height);

      for (let row = 0; row < rows; row++) {
        const by = offsetY + row * pitch;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          const v = displayGrid[rowOffset + col];
          if (v <= 0.02) continue;
          const bx = offsetX + col * pitch;
          drawLitBox(ctx, bx, by, boxSize, v, r, g, b);
        }
      }
      ctx.shadowBlur = 0;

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
