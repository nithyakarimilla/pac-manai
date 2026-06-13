import { MAP_WIDTH, MAP_HEIGHT, TILE_SIZE, COLORS } from './constants';
import { GameState, GamePhase, GhostState, Direction, EntityType } from './types';

export class Renderer {
  private ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  public render(state: GameState, tick: number) {
    // Clear
    this.ctx.fillStyle = COLORS.background;
    this.ctx.fillRect(0, 0, MAP_WIDTH * TILE_SIZE, MAP_HEIGHT * TILE_SIZE);

    this.renderGrid(state.grid);
    this.renderPellets(state.grid, tick);

    // Render all ghosts
    state.ghosts.forEach(ghost => this.renderGhost(ghost, tick, state.killAnimationTicks || 0, state.frightenedTicksRemaining || 0));
    
    if (state.phase === GamePhase.ANIMATING_KILL) {
        // Shrink pacman during kill animation
        const progress = Math.min(1, state.killAnimationTicks / 60);
        this.ctx.save();
        this.ctx.translate(state.pacman.pos.x + TILE_SIZE / 2, state.pacman.pos.y + TILE_SIZE / 2);
        this.ctx.scale(1 - progress, 1 - progress);
        this.ctx.translate(-(state.pacman.pos.x + TILE_SIZE / 2), -(state.pacman.pos.y + TILE_SIZE / 2));
        this.renderPacman(state.pacman, tick);
        this.ctx.restore();
    } else {
        // Render PacMan normally if not in kill phase
        this.renderPacman(state.pacman, tick);
    }
  }

  private renderGrid(grid: number[][]) {
    this.ctx.strokeStyle = '#06b6d4'; // Neon cyan
    this.ctx.lineWidth = 2;
    this.ctx.shadowBlur = 8;
    this.ctx.shadowColor = '#06b6d4';
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (grid[y][x] === 1) {
           // Glowing outline frame
           this.ctx.strokeRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }
    
    // Solid fill inside blocks
    this.ctx.shadowBlur = 0;
    this.ctx.fillStyle = '#0f172a'; // slate-900 or something very dark but slightly tinted
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (grid[y][x] === 1) {
           this.ctx.fillRect(x * TILE_SIZE + 3, y * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
        }
      }
    }
  }

  private renderPellets(grid: number[][], tick: number) {
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const cx = x * TILE_SIZE + TILE_SIZE / 2;
        const cy = y * TILE_SIZE + TILE_SIZE / 2;
        
        if (grid[y][x] === 2) {
          this.ctx.fillStyle = COLORS.pellet;
          this.ctx.beginPath();
          this.ctx.arc(cx, cy, 3, 0, Math.PI * 2);
          this.ctx.fill();
        } else if (grid[y][x] === 3) {
          if (tick % 30 < 15) { // blinking effect
            this.ctx.fillStyle = COLORS.pellet;
            this.ctx.beginPath();
            this.ctx.arc(cx, cy, 8, 0, Math.PI * 2);
            this.ctx.fill();
          }
        }
      }
    }
  }

  private renderPacman(pacman: any, tick: number) {
    const px = pacman.pos.x + TILE_SIZE / 2;
    const py = pacman.pos.y + TILE_SIZE / 2;
    const radius = TILE_SIZE / 2 - 2;

    let angleOffset = 0;
    if (pacman.dir === Direction.RIGHT) angleOffset = 0;
    else if (pacman.dir === Direction.DOWN) angleOffset = Math.PI / 2;
    else if (pacman.dir === Direction.LEFT) angleOffset = Math.PI;
    else if (pacman.dir === Direction.UP) angleOffset = -Math.PI / 2;

    // Chomp animation
    const mouthOpenOffset = pacman.dir !== Direction.NONE ? (Math.sin(tick * 0.4) + 1) / 2 : 0.5;
    const mouthAngle = 0.2 + 0.6 * mouthOpenOffset;

    this.ctx.fillStyle = COLORS.pacman;
    this.ctx.beginPath();
    this.ctx.arc(px, py, radius, angleOffset + mouthAngle, angleOffset + 2 * Math.PI - mouthAngle);
    this.ctx.lineTo(px, py);
    this.ctx.fill();
  }

  private renderGhost(ghost: any, tick: number, killAnimationTicks: number = 0, frightenedTicksRemaining: number = 0) {
    let px = ghost.pos.x;
    let py = ghost.pos.y;
    let s = TILE_SIZE;
    
    if (ghost.state === GhostState.KILLING) {
        // Expand rapidly
        const progress = Math.min(1, killAnimationTicks / 60);
        const expandFactor = 1 + progress * 2.5; // Grow up to 3.5x size
        s = TILE_SIZE * expandFactor;
        
        // Centered expansion
        px -= (s - TILE_SIZE) / 2;
        py -= (s - TILE_SIZE) / 2;
    }
    
    this.ctx.save();
    this.ctx.translate(px, py);

    let color = ghost.color;
    if (ghost.state === GhostState.FRIGHTENED) {
       // Start flashing only when less than 3 seconds (180 ticks at 60fps) remaining
       if (frightenedTicksRemaining > 0 && frightenedTicksRemaining < 180) {
           // Flash faster as it gets closer to 0
           const flashRate = frightenedTicksRemaining < 60 ? 10 : 20;
           color = (tick % flashRate < flashRate / 2) ? COLORS.ghostFrightenedFlash : COLORS.ghostFrightened;
       } else {
           color = COLORS.ghostFrightened;
       }
    } else if (ghost.state === GhostState.EATEN) {
        color = 'transparent'; // Only draw eyes
    } else if (ghost.state === GhostState.KILLING) {
        // Ominous red glow pulse
        const pulse = (Math.sin(tick * 1.5) + 1) / 2; // 0 to 1
        const r = 100 + pulse * 155;
        color = `rgb(${r}, 0, 0)`; // Red
        
        // Add a red glow
        this.ctx.shadowBlur = 15 + pulse * 30;
        this.ctx.shadowColor = 'red';
    }

    if (ghost.state !== GhostState.EATEN) {
        // Body
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(s / 2, s / 2, s / 2 - 2, Math.PI, 0); // Head
        this.ctx.lineTo(s - 2, s - 2);

        // Zigzag bottom
        const bumps = 3;
        const bumpW = (s - 4) / bumps;
        const step = tick % 20 < 10 ? 0 : 1; // Wiggle effect
        const scale = s / TILE_SIZE;
        
        for (let i = bumps; i >= 0; i--) {
            this.ctx.lineTo((s - 2) - i * bumpW + ((i%2!==0)?step*scale:-step*scale), s - ((i%2===0)?1:4*scale));
        }

        this.ctx.lineTo(2, s / 2);
        this.ctx.fill();
    }

    this.ctx.shadowBlur = 0; // Clear shadow for eyes
    const scale = s / TILE_SIZE;

    // Eyes
    this.ctx.fillStyle = 'white';
    if (ghost.state === GhostState.KILLING) this.ctx.fillStyle = '#ffcccc'; // slightly red tinted eyes
    this.ctx.beginPath();
    this.ctx.arc(s/3, s/3, 4 * scale, 0, Math.PI*2);
    this.ctx.arc((s/3)*2, s/3, 4 * scale, 0, Math.PI*2);
    this.ctx.fill();

    // Pupils (look towards direction)
    let pxOfs = (ghost.dir === Direction.LEFT ? -1 : ghost.dir === Direction.RIGHT ? 1 : 0) * scale;
    let pyOfs = (ghost.dir === Direction.UP ? -1 : ghost.dir === Direction.DOWN ? 1 : 0) * scale;
    
    // Unhinged pupils if killing
    if (ghost.state === GhostState.KILLING) {
       pxOfs = (Math.random() - 0.5) * 4 * scale;
       pyOfs = (Math.random() - 0.5) * 4 * scale;
    }
    
    this.ctx.fillStyle = 'blue';
    if (ghost.state === GhostState.FRIGHTENED) this.ctx.fillStyle = COLORS.ghostPinky;
    if (ghost.state === GhostState.KILLING) this.ctx.fillStyle = '#660000'; // Dark red pupils
    
    this.ctx.beginPath();
    this.ctx.arc(s/3 + pxOfs, s/3 + pyOfs, 2 * scale, 0, Math.PI*2);
    this.ctx.arc((s/3)*2 + pxOfs, s/3 + pyOfs, 2 * scale, 0, Math.PI*2);
    this.ctx.fill();

    this.ctx.restore();
  }
}

