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
  x: number;
  y: number;
  baseVx: number;
  baseVy: number;
  vx: number;
  vy: number;
  wanderAngle: number;
  wanderSpeed: number;
  spriteIndex: number;
  pixelSize: number;
  useAccent: boolean;
  baseAlpha: number;
  energy: number;
  phase: number;
}

interface RippleWave {
  x: number;
  y: number;
  startTime: number;
  duration: number;
  maxRadius: number;
  strength: number;
}

interface PixelSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  lifetime: number;
  useAccent: boolean;
}

const GRID_SPACING = 28;
const POINTER_GRID_RADIUS = 125;
const POINTER_GRID_RADIUS_SQ = POINTER_GRID_RADIUS * POINTER_GRID_RADIUS;
const POINTER_SPRITE_RADIUS = 140;
const POINTER_SPRITE_RADIUS_SQ = POINTER_SPRITE_RADIUS * POINTER_SPRITE_RADIUS;
const CLICK_REPEL_RADIUS = 190;

// '#' = main pixel, '@' = bright highlight pixel, '.' = empty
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

function createEntities(width: number, height: number): DriftingEntity[] {
  const count = Math.max(12, Math.min(26, Math.floor((width * height) / 46000)));
  const entities: DriftingEntity[] = [];
  const sizeOptions = [2.5, 3, 3.5];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 8 + Math.random() * 14;
    const baseVx = Math.cos(angle) * speed;
    const baseVy = Math.sin(angle) * speed;

    entities.push({
      x: Math.random() * Math.max(1, width),
      y: Math.random() * Math.max(1, height),
      baseVx,
      baseVy,
      vx: baseVx,
      vy: baseVy,
      wanderAngle: angle,
      wanderSpeed: (Math.random() - 0.5) * 0.45,
      spriteIndex: (i + Math.floor(Math.random() * 3)) % PIXEL_SPRITES.length,
      pixelSize: sizeOptions[i % sizeOptions.length],
      useAccent: Math.random() < 0.45,
      baseAlpha: 0.14 + Math.random() * 0.1,
      energy: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  return entities;
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  cx: number,
  cy: number,
  pixelSize: number,
  alpha: number,
  energy: number,
  useAccent: boolean,
  rgb: readonly [number, number, number],
  frameIndex: number
) {
  const frame = sprite.frames[frameIndex % sprite.frames.length];
  const rows = frame.length;
  const cols = frame[0]?.length ?? 0;
  const scale = 1 + energy * 0.18;
  const cell = pixelSize * scale;
  const startX = cx - (cols * cell) / 2;
  const startY = cy - (rows * cell) / 2;
  const [r, g, b] = rgb;

  const mainR = useAccent ? r : 228;
  const mainG = useAccent ? g : 228;
  const mainB = useAccent ? b : 235;

  const hiR = useAccent ? Math.round(r + (255 - r) * 0.55) : 255;
  const hiG = useAccent ? Math.round(g + (255 - g) * 0.55) : 255;
  const hiB = useAccent ? Math.round(b + (255 - b) * 0.55) : 255;

  if (energy > 0.12) {
    ctx.shadowBlur = energy * 10;
    ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${(energy * 0.65).toFixed(3)})`;
  } else {
    ctx.shadowBlur = 0;
  }

  // Main pixels
  ctx.fillStyle = `rgba(${mainR}, ${mainG}, ${mainB}, ${alpha.toFixed(3)})`;
  for (let row = 0; row < rows; row++) {
    const line = frame[row];
    for (let col = 0; col < cols; col++) {
      if (line[col] === '#') {
        ctx.fillRect(
          Math.round(startX + col * cell),
          Math.round(startY + row * cell),
          Math.ceil(cell - 0.35),
          Math.ceil(cell - 0.35)
        );
      }
    }
  }

  // Highlight pixels
  const hiAlpha = Math.min(0.92, alpha * 1.35);
  ctx.fillStyle = `rgba(${hiR}, ${hiG}, ${hiB}, ${hiAlpha.toFixed(3)})`;
  for (let row = 0; row < rows; row++) {
    const line = frame[row];
    for (let col = 0; col < cols; col++) {
      if (line[col] === '@') {
        ctx.fillRect(
          Math.round(startX + col * cell),
          Math.round(startY + row * cell),
          Math.ceil(cell - 0.35),
          Math.ceil(cell - 0.35)
        );
      }
    }
  }

  ctx.shadowBlur = 0;
}

export function ChatPixelBackdrop({ rgb, personaId }: ChatPixelBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetRgbRef = useRef<[number, number, number]>(rgb);
  const currentRgbRef = useRef<[number, number, number]>([rgb[0], rgb[1], rgb[2]]);
  const ripplesRef = useRef<RippleWave[]>([]);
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
      const canvas = canvasRef.current;
      const w = canvas ? canvas.clientWidth || 900 : 900;
      const h = canvas ? canvas.clientHeight || 700 : 700;
      ripplesRef.current.push({
        x: w * 0.5,
        y: h * 0.45,
        startTime: performance.now(),
        duration: 0.95,
        maxRadius: Math.hypot(w, h) * 0.75,
        strength: 0.55,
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

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;
    let gridEnergy = new Float32Array(0);
    let entities: DriftingEntity[] = [];
    let sparks: PixelSpark[] = [];

    const pointer = {
      x: -9999,
      y: -9999,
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

      cols = Math.ceil(width / GRID_SPACING) + 1;
      rows = Math.ceil(height / GRID_SPACING) + 1;
      offsetX = ((width - (cols - 1) * GRID_SPACING) / 2) % GRID_SPACING;
      offsetY = ((height - (rows - 1) * GRID_SPACING) / 2) % GRID_SPACING;
      if (offsetX < 0) offsetX += GRID_SPACING;
      if (offsetY < 0) offsetY += GRID_SPACING;

      gridEnergy = new Float32Array(cols * rows);
      entities = createEntities(width, height);
    };

    const drawStaticFrame = () => {
      const activeRgb = targetRgbRef.current;
      ctx.clearRect(0, 0, width, height);

      // Subtle static square grid
      ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
      for (let row = 0; row < rows; row++) {
        const py = Math.round(offsetY + row * GRID_SPACING);
        for (let col = 0; col < cols; col++) {
          const px = Math.round(offsetX + col * GRID_SPACING);
          ctx.fillRect(px - 1, py - 1, 2, 2);
        }
      }

      // Static resting sprites
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        drawSprite(
          ctx,
          PIXEL_SPRITES[entity.spriteIndex],
          entity.x,
          entity.y,
          entity.pixelSize,
          entity.baseAlpha,
          0,
          entity.useAccent,
          activeRgb,
          0
        );
      }
    };

    rebuildScene();

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId: number | null = null;
    let lastNow = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;

      if (lx < 0 || lx > width || ly < 0 || ly > height) {
        pointer.active = false;
        return;
      }

      const now = performance.now();
      const dtMove = Math.max(0.008, (now - pointer.lastMoveTime) / 1000);
      if (pointer.active && dtMove < 0.25) {
        pointer.vx = Math.max(-900, Math.min(900, (lx - pointer.x) / dtMove));
        pointer.vy = Math.max(-900, Math.min(900, (ly - pointer.y) / dtMove));
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }

      pointer.x = lx;
      pointer.y = ly;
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
      const rect = canvas.getBoundingClientRect();
      const lx = e.clientX - rect.left;
      const ly = e.clientY - rect.top;

      if (lx < 0 || lx > width || ly < 0 || ly > height) return;

      ripplesRef.current.push({
        x: lx,
        y: ly,
        startTime: performance.now(),
        duration: 0.75,
        maxRadius: 280,
        strength: 0.9,
      });
      if (ripplesRef.current.length > 5) {
        ripplesRef.current.shift();
      }

      // Push nearby sprites outward & boost energy
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];
        const dx = entity.x - lx;
        const dy = entity.y - ly;
        const dist = Math.hypot(dx, dy);
        if (dist < CLICK_REPEL_RADIUS) {
          const factor = 1 - dist / CLICK_REPEL_RADIUS;
          const nx = dist > 0.5 ? dx / dist : Math.cos(entity.phase);
          const ny = dist > 0.5 ? dy / dist : Math.sin(entity.phase);
          const impulse = 140 + factor * 190;
          entity.vx += nx * impulse;
          entity.vy += ny * impulse;
          entity.energy = 1;
        }
      }

      // Burst 7 tiny pixel sparks
      for (let i = 0; i < 7; i++) {
        const angle = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.45;
        const speed = 55 + Math.random() * 115;
        sparks.push({
          x: lx,
          y: ly,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() < 0.5 ? 2 : 3,
          age: 0,
          lifetime: 0.45 + Math.random() * 0.15,
          useAccent: Math.random() < 0.7,
        });
      }
      if (sparks.length > 35) {
        sparks = sparks.slice(-35);
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || motionQuery.matches) return;

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const timeSec = now / 1000;

      // Smoothly lerp RGB toward active persona
      const cur = currentRgbRef.current;
      const tgt = targetRgbRef.current;
      const colorFactor = 1 - Math.exp(-dt * 6);
      cur[0] += (tgt[0] - cur[0]) * colorFactor;
      cur[1] += (tgt[1] - cur[1]) * colorFactor;
      cur[2] += (tgt[2] - cur[2]) * colorFactor;

      const r = Math.round(cur[0]);
      const g = Math.round(cur[1]);
      const b = Math.round(cur[2]);
      const frameRgb: [number, number, number] = [r, g, b];

      // Prune finished ripples
      const activeRipples = ripplesRef.current.filter(
        (rip) => (now - rip.startTime) / 1000 < rip.duration
      );
      ripplesRef.current = activeRipples;

      const gridDecay = Math.exp(-dt * 2.8);
      const isPointerRecent = pointer.active && now - pointer.lastMoveTime < 2200;

      // Decay pointer swipe velocity
      pointer.vx *= Math.exp(-dt * 8);
      pointer.vy *= Math.exp(-dt * 8);

      // Energize pixel grid around pointer
      if (isPointerRecent) {
        const minCol = Math.max(
          0,
          Math.floor((pointer.x - POINTER_GRID_RADIUS - offsetX) / GRID_SPACING)
        );
        const maxCol = Math.min(
          cols - 1,
          Math.ceil((pointer.x + POINTER_GRID_RADIUS - offsetX) / GRID_SPACING)
        );
        const minRow = Math.max(
          0,
          Math.floor((pointer.y - POINTER_GRID_RADIUS - offsetY) / GRID_SPACING)
        );
        const maxRow = Math.min(
          rows - 1,
          Math.ceil((pointer.y + POINTER_GRID_RADIUS - offsetY) / GRID_SPACING)
        );

        for (let row = minRow; row <= maxRow; row++) {
          const cy = offsetY + row * GRID_SPACING;
          const dy = cy - pointer.y;
          for (let col = minCol; col <= maxCol; col++) {
            const cx = offsetX + col * GRID_SPACING;
            const dx = cx - pointer.x;
            const distSq = dx * dx + dy * dy;
            if (distSq < POINTER_GRID_RADIUS_SQ) {
              const norm = 1 - distSq / POINTER_GRID_RADIUS_SQ;
              const boost = norm * norm * 0.88;
              const idx = row * cols + col;
              if (boost > gridEnergy[idx]) {
                gridEnergy[idx] = boost;
              }
            }
          }
        }
      }

      // Energize pixel grid along click/persona ripples
      for (let i = 0; i < activeRipples.length; i++) {
        const rip = activeRipples[i];
        const p = (now - rip.startTime) / 1000 / rip.duration;
        const radius = p * rip.maxRadius;
        const fade = (1 - p) * rip.strength;
        const band = 52;

        const minCol = Math.max(
          0,
          Math.floor((rip.x - radius - band - offsetX) / GRID_SPACING)
        );
        const maxCol = Math.min(
          cols - 1,
          Math.ceil((rip.x + radius + band - offsetX) / GRID_SPACING)
        );
        const minRow = Math.max(
          0,
          Math.floor((rip.y - radius - band - offsetY) / GRID_SPACING)
        );
        const maxRow = Math.min(
          rows - 1,
          Math.ceil((rip.y + radius + band - offsetY) / GRID_SPACING)
        );

        for (let row = minRow; row <= maxRow; row++) {
          const cy = offsetY + row * GRID_SPACING;
          for (let col = minCol; col <= maxCol; col++) {
            const cx = offsetX + col * GRID_SPACING;
            const dist = Math.hypot(cx - rip.x, cy - rip.y);
            const delta = Math.abs(dist - radius);
            if (delta < band) {
              const ringVal = Math.exp(-(delta * delta) / 850) * fade;
              const idx = row * cols + col;
              if (ringVal > gridEnergy[idx]) {
                gridEnergy[idx] = ringVal;
              }
            }
          }
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Layer 1: Square pixel grid
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
      for (let row = 0; row < rows; row++) {
        const py = Math.round(offsetY + row * GRID_SPACING);
        for (let col = 0; col < cols; col++) {
          const idx = row * cols + col;
          gridEnergy[idx] *= gridDecay;
          if (gridEnergy[idx] <= 0.025) {
            const px = Math.round(offsetX + col * GRID_SPACING);
            ctx.fillRect(px - 1, py - 1, 2, 2);
          }
        }
      }

      for (let row = 0; row < rows; row++) {
        const py = Math.round(offsetY + row * GRID_SPACING);
        for (let col = 0; col < cols; col++) {
          const v = gridEnergy[row * cols + col];
          if (v <= 0.025) continue;

          const px = Math.round(offsetX + col * GRID_SPACING);
          const clamped = Math.min(1, v);
          const hot = Math.max(0, (clamped - 0.55) / 0.45);
          const mix = Math.min(0.8, hot * 0.8);
          const dr = Math.round(r + (255 - r) * mix);
          const dg = Math.round(g + (255 - g) * mix);
          const db = Math.round(b + (255 - b) * mix);

          ctx.shadowBlur = clamped * 8;
          ctx.shadowColor = `rgba(${r}, ${g}, ${b}, ${(clamped * 0.75).toFixed(3)})`;
          ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${(0.16 + clamped * 0.72).toFixed(3)})`;

          const size = clamped > 0.45 ? 3 : 2;
          const half = Math.floor(size / 2);
          ctx.fillRect(px - half, py - half, size, size);
        }
      }
      ctx.shadowBlur = 0;

      // Layer 2: Drifting pixel shapes, objects & emojis
      const margin = 36;
      const velRecover = 1 - Math.exp(-dt * 2.4);
      const energyDecay = Math.exp(-dt * 3.0);

      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];

        // Organic gentle wander
        entity.wanderAngle += entity.wanderSpeed * dt;
        const speed = Math.hypot(entity.baseVx, entity.baseVy);
        entity.baseVx = Math.cos(entity.wanderAngle) * speed;
        entity.baseVy = Math.sin(entity.wanderAngle) * speed;

        // Pointer hover repel + swipe flick + energy boost
        if (isPointerRecent) {
          const dx = entity.x - pointer.x;
          const dy = entity.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < POINTER_SPRITE_RADIUS_SQ) {
            const dist = Math.sqrt(distSq);
            const norm = 1 - dist / POINTER_SPRITE_RADIUS;
            const nx = dist > 0.5 ? dx / dist : Math.cos(entity.phase);
            const ny = dist > 0.5 ? dy / dist : Math.sin(entity.phase);

            const repelAccel = norm * 320;
            entity.vx += (nx * repelAccel + pointer.vx * 0.12 * norm) * dt;
            entity.vy += (ny * repelAccel + pointer.vy * 0.12 * norm) * dt;
            entity.energy = Math.min(1, Math.max(entity.energy, norm * 1.15));
          }
        }

        entity.vx += (entity.baseVx - entity.vx) * velRecover;
        entity.vy += (entity.baseVy - entity.vy) * velRecover;
        entity.energy *= energyDecay;

        entity.x += entity.vx * dt;
        entity.y += entity.vy * dt;

        // Wrap smoothly around canvas edges
        if (entity.x < -margin) entity.x = width + margin;
        else if (entity.x > width + margin) entity.x = -margin;
        if (entity.y < -margin) entity.y = height + margin;
        else if (entity.y > height + margin) entity.y = -margin;

        const bobY = Math.sin(timeSec * 1.6 + entity.phase) * 2.2;
        const alpha = Math.min(0.74, entity.baseAlpha + entity.energy * 0.52);
        const frameIdx = Math.floor(timeSec * 1.4 + entity.phase) % 2;

        drawSprite(
          ctx,
          PIXEL_SPRITES[entity.spriteIndex],
          entity.x,
          entity.y + bobY,
          entity.pixelSize,
          alpha,
          entity.energy,
          entity.useAccent,
          frameRgb,
          frameIdx
        );
      }

      // Layer 3: Click burst pixel sparks
      if (sparks.length > 0) {
        const sparkDamping = Math.exp(-dt * 4.5);
        const remaining: PixelSpark[] = [];

        for (let i = 0; i < sparks.length; i++) {
          const spark = sparks[i];
          spark.age += dt;
          if (spark.age >= spark.lifetime) continue;

          spark.vx *= sparkDamping;
          spark.vy *= sparkDamping;
          spark.x += spark.vx * dt;
          spark.y += spark.vy * dt;

          const lifeLeft = 1 - spark.age / spark.lifetime;
          const alpha = (lifeLeft * 0.85).toFixed(3);
          ctx.fillStyle = spark.useAccent
            ? `rgba(${r}, ${g}, ${b}, ${alpha})`
            : `rgba(244, 244, 245, ${alpha})`;
          ctx.fillRect(
            Math.round(spark.x - spark.size / 2),
            Math.round(spark.y - spark.size / 2),
            spark.size,
            spark.size
          );

          remaining.push(spark);
        }

        sparks = remaining;
      }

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
