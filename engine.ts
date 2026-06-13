import { MAP, MAP_WIDTH, MAP_HEIGHT, TILE_SIZE, COLORS } from './constants';
import { GameState, GamePhase, Direction, Vector2, PacMan, Ghost, GhostState, EntityType, ControlMode } from './types';
import { audioSynth } from './audio';

// Helper to get unit vectors
export const dirToVec = (dir: Direction): Vector2 => {
  switch (dir) {
    case Direction.UP: return { x: 0, y: -1 };
    case Direction.DOWN: return { x: 0, y: 1 };
    case Direction.LEFT: return { x: -1, y: 0 };
    case Direction.RIGHT: return { x: 1, y: 0 };
    default: return { x: 0, y: 0 };
  }
};

export class SimulationEngine {
  public state: GameState;

  constructor(controlMode: ControlMode = ControlMode.PLAYER) {
    this.state = this.getInitialState(controlMode);
  }

  public getInitialState(controlMode: ControlMode): GameState {
    const grid = MAP.map(row => [...row]);
    
    // Find spawns
    let pacSpawn = { x: 9, y: 11 };
    let ghostSpawns: Vector2[] = [];
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (grid[y][x] === 5) {
          pacSpawn = { x, y };
          grid[y][x] = 0; // Clear
        } else if (grid[y][x] === 4) {
          ghostSpawns.push({ x, y });
          grid[y][x] = 0; // Clear
        }
      }
    }

    let pelletsRemaining = 0;
    grid.forEach(row => row.forEach(cell => {
      if (cell === 2 || cell === 3) pelletsRemaining++;
    }));

    const ghostColors = [COLORS.ghostBlinky, COLORS.ghostPinky, COLORS.ghostInky, COLORS.ghostClyde];

    return {
      phase: GamePhase.PLAYING,
      controlMode,
      tick: 0,
      score: 0,
      pelletsRemaining,
      grid,
      killAnimationTicks: 0,
      killerGhostId: null,
      frightenedTicksRemaining: 0,
      lives: 3,
      level: 1,
      ghostEatMultiplier: 1,
      pacman: {
        id: 'pacman',
        type: EntityType.PACMAN,
        pos: { x: pacSpawn.x * TILE_SIZE, y: pacSpawn.y * TILE_SIZE },
        gridPos: { x: pacSpawn.x, y: pacSpawn.y },
        dir: Direction.NONE,
        nextDir: Direction.LEFT,
        speed: 2
      },
      ghosts: ghostSpawns.map((spawn, i) => ({
        id: `ghost-${i}`,
        type: EntityType.GHOST,
        pos: { x: spawn.x * TILE_SIZE, y: spawn.y * TILE_SIZE },
        gridPos: { x: spawn.x, y: spawn.y },
        dir: Direction.UP,
        nextDir: Direction.UP,
        speed: 1.5,
        color: ghostColors[i % ghostColors.length],
        state: GhostState.SCATTER,
        homeTarget: { x: i === 0 ? MAP_WIDTH : i === 1 ? 0 : i === 2 ? MAP_WIDTH : 0, y: i < 2 ? 0 : MAP_HEIGHT }
      }))
    };
  }

  public update() {
    if (this.state.phase === GamePhase.GAME_OVER) return;

    if (this.state.phase === GamePhase.ANIMATING_KILL) {
      this.state.killAnimationTicks++;
      if (this.state.killAnimationTicks > 60) { // 1 second at 60fps
        const killer = this.state.ghosts.find(g => g.id === this.state.killerGhostId);
        if (killer) {
          let pacSpawn = { x: 9, y: 11 };
          for (let y = 0; y < MAP_HEIGHT; y++) {
            for (let x = 0; x < MAP_WIDTH; x++) {
              if (MAP[y][x] === 5) pacSpawn = { x, y };
            }
          }
          
          this.state.pacman.pos = { x: pacSpawn.x * TILE_SIZE, y: pacSpawn.y * TILE_SIZE };
          this.state.pacman.gridPos = { x: pacSpawn.x, y: pacSpawn.y };
          this.state.pacman.dir = Direction.NONE;
          this.state.pacman.nextDir = Direction.LEFT;
          
          // Reset all ghosts to EATEN state so they return home to reset properly
          for (const g of this.state.ghosts) {
              g.state = GhostState.EATEN;
          }
        }
        
        this.state.lives--;
        if (this.state.lives <= 0) {
          this.state.phase = GamePhase.GAME_OVER;
        } else {
          this.state.phase = GamePhase.PLAYING;
        }
        this.state.killAnimationTicks = 0;
      }
      return;
    }

    this.state.tick++;

    // Global Phase changes (Scatter <-> Chase)
    const modeTick = this.state.tick % 1800; // 30 sec cycle
    const globalMode = modeTick < 420 ? GhostState.SCATTER : GhostState.CHASE; // 7 sec scatter, 23 sec chase

    if (this.state.frightenedTicksRemaining > 0) {
        this.state.frightenedTicksRemaining--;
        if (this.state.frightenedTicksRemaining === 0) {
            this.state.ghostEatMultiplier = 1; // Reset multiplier when frightened ends
            this.state.ghosts.forEach(g => {
                if (g.state === GhostState.FRIGHTENED) g.state = globalMode;
            });
        }
    }

    if (this.state.controlMode === ControlMode.AI) {
      this.updatePacmanAI();
    }

    // Movement: PacMan
    this.moveEntity(this.state.pacman);

    // Consume pellets
    this.consumePellet();

    // Movement & Logic: Ghosts
    for (const ghost of this.state.ghosts) {
      if (ghost.state !== GhostState.FRIGHTENED && ghost.state !== GhostState.EATEN) {
        ghost.state = globalMode;
      }
      
      this.updateGhostAI(ghost);
      this.moveEntity(ghost);
      
      // Collision specifically during normal playing
      const dist = Math.hypot(this.state.pacman.pos.x - ghost.pos.x, this.state.pacman.pos.y - ghost.pos.y);
      if (dist < TILE_SIZE * 0.8) {
        if (ghost.state === GhostState.FRIGHTENED) {
          ghost.state = GhostState.EATEN;
          this.state.score += 200 * this.state.ghostEatMultiplier;
          this.state.ghostEatMultiplier *= 2;
          audioSynth.playEatGhost();
        } else if (ghost.state !== GhostState.EATEN) {
          // MONSTER KILL ANIMATION TRIGGERED
          this.state.phase = GamePhase.ANIMATING_KILL;
          this.state.killerGhostId = ghost.id;
          ghost.state = GhostState.KILLING;
          audioSynth.playDeath();
          return; // Pause game logic immediately
        }
      }
    }
  }

  public setPacmanInput(dir: Direction) {
    if (this.state.phase === GamePhase.PLAYING) {
      this.state.pacman.nextDir = dir;
    }
  }

  private updatePacmanAI() {
    const p = this.state.pacman;
    if (p.pos.x % TILE_SIZE === 0 && p.pos.y % TILE_SIZE === 0) {
      const gx = p.pos.x / TILE_SIZE;
      const gy = p.pos.y / TILE_SIZE;

      const possibleDirs: Direction[] = [];
      const oppositeDir = this.getOppositeDir(p.dir);

      [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT].forEach(d => {
        if (d === oppositeDir && p.dir !== Direction.NONE) return;
        const vec = dirToVec(d);
        const nx = gx + vec.x;
        const ny = gy + vec.y;
        if (this.state.grid[ny] && this.state.grid[ny][nx] !== 1) {
          possibleDirs.push(d);
        }
      });

      if (possibleDirs.length > 0) {
        // Evaluate all directions
        let bestDir = possibleDirs[0];
        let maxScore = -Infinity;

        for (const d of possibleDirs) {
          const vec = dirToVec(d);
          const nx = gx + vec.x;
          const ny = gy + vec.y;
          
          let score = 0;

          // Ghost distance
          let nearestGhostDist = Infinity;
          let nearestGhostFrightened = false;
          for (const ghost of this.state.ghosts) {
            if (ghost.state === GhostState.EATEN || ghost.state === GhostState.KILLING) continue;
            const dist = Math.hypot(nx - ghost.gridPos.x, ny - ghost.gridPos.y);
            if (dist < nearestGhostDist) {
              nearestGhostDist = dist;
              nearestGhostFrightened = ghost.state === GhostState.FRIGHTENED;
            }
          }

          if (nearestGhostDist < 4) {
            if (nearestGhostFrightened) {
              score += (10 - nearestGhostDist) * 50; // Chase frightened
            } else {
              score -= (10 - nearestGhostDist) * 100; // Run away
            }
          }

          // Look ahead for pellets in a naive way
          for (let step = 1; step <= 8; step++) {
            const lx = gx + vec.x * step;
            const ly = gy + vec.y * step;
            if (this.state.grid[ly] && this.state.grid[ly][lx]) {
               if (this.state.grid[ly][lx] === 1) break; // wall blocks path
               if (this.state.grid[ly][lx] === 2) score += 10 / step;
               if (this.state.grid[ly][lx] === 3) score += 30 / step;
            }
          }
          
          // Slight randomness to avoid getting stuck
          score += Math.random();

          if (score > maxScore) {
            maxScore = score;
            bestDir = d;
          }
        }
        
        p.nextDir = bestDir;
      } else {
        p.nextDir = oppositeDir;
      }
    }
  }

  private consumePellet() {
    const p = this.state.pacman;
    const gx = Math.floor((p.pos.x + TILE_SIZE / 2) / TILE_SIZE);
    const gy = Math.floor((p.pos.y + TILE_SIZE / 2) / TILE_SIZE);

    if (this.state.grid[gy] && this.state.grid[gy][gx]) {
      const cell = this.state.grid[gy][gx];
      if (cell === 2) {
        this.state.grid[gy][gx] = 0;
        this.state.score += 10;
        this.state.pelletsRemaining--;
        audioSynth.playEatPellet();
      } else if (cell === 3) {
        this.state.grid[gy][gx] = 0;
        this.state.score += 50;
        this.state.pelletsRemaining--;
        audioSynth.playPowerPellet();
        // Decrease frightened duration with level (max 10 seconds, minus bounded by level)
        const frightenedDuration = Math.max(0, 600 - (this.state.level - 1) * 120);
        this.state.frightenedTicksRemaining = frightenedDuration;
        this.state.ghostEatMultiplier = 1;
        // Frighten ghosts
        this.state.ghosts.forEach(g => {
          if (g.state !== GhostState.EATEN && g.state !== GhostState.KILLING) {
            if (g.state !== GhostState.FRIGHTENED) {
                 g.dir = this.getOppositeDir(g.dir);
                 g.nextDir = g.dir;
            }
            g.state = GhostState.FRIGHTENED;
          }
        });
      }
    }
    
    if (this.state.pelletsRemaining <= 0) {
      this.levelUp();
    }
  }

  private levelUp() {
    this.state.level++;
    
    // Reset grid
    const initialGrid = MAP.map(row => [...row]);
    // Clear spawns
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (initialGrid[y][x] === 4 || initialGrid[y][x] === 5) {
          initialGrid[y][x] = 0;
        }
      }
    }

    // Level 256 Kill Screen (integer overflow bug replication)
    if (this.state.level >= 256) {
       for (let y = 0; y < MAP_HEIGHT; y++) {
          for (let x = 12; x < MAP_WIDTH; x++) {
             initialGrid[y][x] = Math.random() > 0.5 ? 1 : 0; // Random garbage data
          }
       }
    }

    this.state.grid = initialGrid;
    
    let newPellets = 0;
    initialGrid.forEach(row => row.forEach(c => {
      if (c === 2 || c === 3) newPellets++;
    }));
    this.state.pelletsRemaining = newPellets;

    let pacSpawn = { x: 9, y: 11 };
    let ghostSpawns: Vector2[] = [];
    
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        if (MAP[y][x] === 5) pacSpawn = { x, y };
        else if (MAP[y][x] === 4) ghostSpawns.push({ x, y });
      }
    }

    // Reset pacman
    this.state.pacman.pos = { x: pacSpawn.x * TILE_SIZE, y: pacSpawn.y * TILE_SIZE };
    this.state.pacman.gridPos = { x: pacSpawn.x, y: pacSpawn.y };
    this.state.pacman.dir = Direction.NONE;
    this.state.pacman.nextDir = Direction.LEFT;
    
    // Speed increases slightly with level, up to a cap
    // Speeds must perfectly divide TILE_SIZE (24).
    // divisors: 1, 1.5, 2, 2.4, 3, 4
    let speedIdx = Math.min(3, Math.floor(this.state.level / 2));
    const ghostSpeeds = [1.5, 2, 2.4, 3];
    const newGhostSpeed = ghostSpeeds[speedIdx];

    // Reset ghosts
    this.state.ghosts.forEach((g, i) => {
      // In case the map has fewer spawns than ghosts
      const spawn = ghostSpawns[i] || ghostSpawns[0]; 
      g.pos = { x: spawn.x * TILE_SIZE, y: spawn.y * TILE_SIZE };
      g.gridPos = { x: spawn.x, y: spawn.y };
      g.state = GhostState.SCATTER;
      g.dir = Direction.UP;
      g.nextDir = Direction.UP;
      g.speed = newGhostSpeed;
    });

    this.state.frightenedTicksRemaining = 0;
    this.state.phase = GamePhase.PLAYING;
  }

  private checkIntersection(entity: PacMan | Ghost) {
    const gx = Math.round(entity.pos.x / TILE_SIZE);
    const gy = Math.round(entity.pos.y / TILE_SIZE);
    entity.gridPos = { x: gx, y: gy };

    if (entity.type === EntityType.PACMAN) {
      if (entity.nextDir !== Direction.NONE && entity.nextDir !== entity.dir) {
         const vec = dirToVec(entity.nextDir);
         let nx = gx + vec.x;
         const ny = gy + vec.y;
         if (nx < 0) nx = MAP_WIDTH - 1;
         if (nx >= MAP_WIDTH) nx = 0;
         
         // Prevent PacMan from entering ghost house
         const isGhostHouse = ny === 9 && (nx >= 8 && nx <= 10) || ny === 8 && nx === 9;
         
         if (this.state.grid[ny] && this.state.grid[ny][nx] !== 1 && !isGhostHouse) {
           entity.dir = entity.nextDir;
         }
      }
    } else {
      // Ghost AI
      const ghost = entity as Ghost;
      let target = ghost.homeTarget;

      if (ghost.state === GhostState.CHASE) {
         const pacGrid = this.state.pacman.gridPos;
         const pacDirVec = dirToVec(this.state.pacman.dir);
         if (ghost.id === 'ghost-0') {
            target = pacGrid;
         } else if (ghost.id === 'ghost-1') {
            target = { x: pacGrid.x + 4 * pacDirVec.x, y: pacGrid.y + 4 * pacDirVec.y };
         } else if (ghost.id === 'ghost-2') {
            const blinky = this.state.ghosts.find(g => g.id === 'ghost-0');
            const offsetTarget = { x: pacGrid.x + 2 * pacDirVec.x, y: pacGrid.y + 2 * pacDirVec.y };
            if (blinky) {
               const dx = offsetTarget.x - blinky.gridPos.x;
               const dy = offsetTarget.y - blinky.gridPos.y;
               target = { x: blinky.gridPos.x + dx * 2, y: blinky.gridPos.y + dy * 2 };
            } else {
               target = pacGrid;
            }
         } else if (ghost.id === 'ghost-3') {
            const dist = Math.hypot(pacGrid.x - ghost.gridPos.x, pacGrid.y - ghost.gridPos.y);
            if (dist > 8) {
               target = pacGrid;
            } else {
               target = ghost.homeTarget;
            }
         } else {
            target = pacGrid;
         }
      } else if (ghost.state === GhostState.FRIGHTENED) {
         target = { x: Math.random() * MAP_WIDTH, y: Math.random() * MAP_HEIGHT };
      } else if (ghost.state === GhostState.EATEN) {
         target = { x: 9, y: 9 };
         if (Math.abs(ghost.gridPos.x - target.x) <= 1 && Math.abs(ghost.gridPos.y - target.y) <= 1) {
             ghost.state = GhostState.SCATTER;
             target = ghost.homeTarget; // Update immediately so A* finds a path out correctly
         }
      }

      const possibleDirs: Direction[] = [];
      const oppositeDir = this.getOppositeDir(ghost.dir);

      [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT].forEach(d => {
        if (d === oppositeDir && ghost.dir !== Direction.NONE) return; // No reversing unless forced
        const vec = dirToVec(d);
        let nx = gx + vec.x;
        const ny = gy + vec.y;
        if (nx < 0) nx = Math.floor(MAP_WIDTH - 1);
        if (nx >= MAP_WIDTH) nx = 0;
        if (this.state.grid[ny] && this.state.grid[ny][nx] !== 1) {
          possibleDirs.push(d);
        }
      });

      if (possibleDirs.length > 0) {
        if (ghost.state === GhostState.FRIGHTENED) {
           // For frightened, we can just use the furthest neighbor distance check
           let bestDir = possibleDirs[0];
           let maxF = -Infinity;
           for (const d of possibleDirs) {
             const vec = dirToVec(d);
             const dist = Math.hypot((gx + vec.x) - target.x, (gy + vec.y) - target.y);
             if (dist > maxF) { maxF = dist; bestDir = d; }
           }
           ghost.dir = bestDir;
        } else {
           ghost.dir = this.getNextDirAStar(gx, gy, target.x, target.y, possibleDirs);
        }
      } else {
        ghost.dir = oppositeDir;
      }
    }
  }

  private getNextDirAStar(startX: number, startY: number, targetX: number, targetY: number, possibleDirs: Direction[]): Direction {
    let closestDist = Infinity;
    let bestFirstStep: Direction | null = null;
    
    // Check if target is immediately adjacent
    for (const d of possibleDirs) {
        const vec = dirToVec(d);
        if (startX + vec.x === Math.round(targetX) && startY + vec.y === Math.round(targetY)) {
            return d;
        }
    }

    interface Node {
      x: number;
      y: number;
      g: number;
      h: number;
      f: number;
      firstStep: Direction | null;
    }

    const openSet: Node[] = [];
    const closedSet = new Set<string>();

    openSet.push({
      x: startX,
      y: startY,
      g: 0,
      h: Math.hypot(startX - targetX, startY - targetY),
      f: Math.hypot(startX - targetX, startY - targetY),
      firstStep: null
    });

    let iterations = 0;
    const MAX_ITERATIONS = 400; // Small limit to prevent frame drops

    while (openSet.length > 0 && iterations < MAX_ITERATIONS) {
      iterations++;
      
      // Get node with lowest f
      let lowestIndex = 0;
      for (let i = 1; i < openSet.length; i++) {
        if (openSet[i].f < openSet[lowestIndex].f) {
           lowestIndex = i;
        } else if (openSet[i].f === openSet[lowestIndex].f) {
           if (openSet[i].h < openSet[lowestIndex].h) {
              lowestIndex = i;
           }
        }
      }
      const current = openSet.splice(lowestIndex, 1)[0];

      const distToTarget = current.h;
      if (distToTarget < closestDist && current.firstStep !== null) {
        closestDist = distToTarget;
        bestFirstStep = current.firstStep;
      }

      if (current.x === Math.round(targetX) && current.y === Math.round(targetY)) {
         if (current.firstStep !== null) return current.firstStep;
      }

      const key = `${current.x},${current.y}`;
      closedSet.add(key);

      const dirsToCheck = current.g === 0 ? possibleDirs : [Direction.UP, Direction.DOWN, Direction.LEFT, Direction.RIGHT];

      for (const d of dirsToCheck) {
        const vec = dirToVec(d);
        let nx = current.x + vec.x;
        let ny = current.y + vec.y;

        if (nx < 0) nx = MAP_WIDTH - 1;
        if (nx >= MAP_WIDTH) nx = 0;

        if (ny >= 0 && ny < MAP_HEIGHT && this.state.grid[ny] && this.state.grid[ny][nx] !== 1) {
          const nKey = `${nx},${ny}`;
          if (closedSet.has(nKey)) continue;

          const g = current.g + 1;
          const h = Math.hypot(nx - targetX, ny - targetY);
          const f = g + h;
          const firstStep = current.g === 0 ? d : current.firstStep;

          let inOpenSet = false;
          let existingNodeIdx = -1;
          for(let i=0; i<openSet.length; i++) {
             if (openSet[i].x === nx && openSet[i].y === ny) {
                inOpenSet = true;
                existingNodeIdx = i;
                break;
             }
          }

          if (inOpenSet) {
            if (g < openSet[existingNodeIdx].g) {
              openSet[existingNodeIdx].g = g;
              openSet[existingNodeIdx].f = f;
              openSet[existingNodeIdx].firstStep = firstStep;
            }
          } else {
            openSet.push({ x: nx, y: ny, g, h, f, firstStep });
          }
        }
      }
    }

    if (bestFirstStep !== null) {
        return bestFirstStep;
    }
    
    return possibleDirs[0];
  }

  private updateGhostAI(ghost: Ghost) {
     // AI handles direction matching inside checkIntersection now!
  }

  private moveEntity(entity: PacMan | Ghost) {
    let speed = entity.speed;
    if (entity.type === EntityType.GHOST) {
        // Slow in tunnel
        if (entity.pos.y === 9 * TILE_SIZE && (entity.pos.x <= 3 * TILE_SIZE || entity.pos.x >= 15 * TILE_SIZE)) {
            speed = 0.75;
        }
        if ((entity as Ghost).state === GhostState.FRIGHTENED) speed = 1;
        if ((entity as Ghost).state === GhostState.EATEN) speed = 3;
        if ((entity as Ghost).state === GhostState.KILLING) speed = 0;
    }

    const vec = dirToVec(entity.dir);
    
    // Calculate precise next center positions
    let nx = entity.pos.x + vec.x * speed;
    let ny = entity.pos.y + vec.y * speed;

    // Detect if we crossed a grid intersection
    let crossed = false;
    if (vec.x > 0 && Math.floor(entity.pos.x / TILE_SIZE) !== Math.floor(nx / TILE_SIZE)) crossed = true;
    if (vec.x < 0 && Math.ceil(entity.pos.x / TILE_SIZE) !== Math.ceil(nx / TILE_SIZE)) crossed = true;
    if (vec.y > 0 && Math.floor(entity.pos.y / TILE_SIZE) !== Math.floor(ny / TILE_SIZE)) crossed = true;
    if (vec.y < 0 && Math.ceil(entity.pos.y / TILE_SIZE) !== Math.ceil(ny / TILE_SIZE)) crossed = true;

    // Always evaluate exact-start intersection logic
    if (entity.pos.x % TILE_SIZE === 0 && entity.pos.y % TILE_SIZE === 0) {
        this.checkIntersection(entity);
        // Recalculate vector in case we turned
        const newVec = dirToVec(entity.dir);
        nx = entity.pos.x + newVec.x * speed;
        ny = entity.pos.y + newVec.y * speed;
    } else if (crossed) {
        // Snap exactly to intersection
        if (vec.x > 0) nx = Math.floor(nx / TILE_SIZE) * TILE_SIZE;
        if (vec.x < 0) nx = Math.ceil(nx / TILE_SIZE) * TILE_SIZE;
        if (vec.y > 0) ny = Math.floor(ny / TILE_SIZE) * TILE_SIZE;
        if (vec.y < 0) ny = Math.ceil(ny / TILE_SIZE) * TILE_SIZE;
        
        entity.pos.x = nx;
        entity.pos.y = ny;
        this.checkIntersection(entity);
        return; // Use remainder of move in next tick avoiding jitter
    }

    // Check forward wall collision
    if (vec.x !== 0 || vec.y !== 0) {
      const collisionVec = dirToVec(entity.dir);
      
      const leadX1 = Math.floor((entity.pos.x + collisionVec.x * speed) / TILE_SIZE);
      const leadX2 = Math.floor((entity.pos.x + collisionVec.x * speed + TILE_SIZE - 0.1) / TILE_SIZE);
      const leadY1 = Math.floor((entity.pos.y + collisionVec.y * speed) / TILE_SIZE);
      const leadY2 = Math.floor((entity.pos.y + collisionVec.y * speed + TILE_SIZE - 0.1) / TILE_SIZE);

      let hitWall = false;
      if (
        this.state.grid[leadY1]?.[leadX1] === 1 ||
        this.state.grid[leadY1]?.[leadX2] === 1 ||
        this.state.grid[leadY2]?.[leadX1] === 1 ||
        this.state.grid[leadY2]?.[leadX2] === 1
      ) {
         hitWall = true;
      }

      if (entity.type === EntityType.PACMAN) {
          const checkGhostHouse = (x: number, y: number) => y === 9 && (x >= 8 && x <= 10) || y === 8 && x === 9;
          if (checkGhostHouse(leadX1, leadY1) || checkGhostHouse(leadX2, leadY1) || checkGhostHouse(leadX1, leadY2) || checkGhostHouse(leadX2, leadY2)) {
              hitWall = true;
          }
      }

      if (hitWall) {
         if (collisionVec.x > 0) nx = Math.floor(entity.pos.x / TILE_SIZE) * TILE_SIZE;
         if (collisionVec.x < 0) nx = Math.ceil(entity.pos.x / TILE_SIZE) * TILE_SIZE;
         if (collisionVec.y > 0) ny = Math.floor(entity.pos.y / TILE_SIZE) * TILE_SIZE;
         if (collisionVec.y < 0) ny = Math.ceil(entity.pos.y / TILE_SIZE) * TILE_SIZE;
         
         if (entity.type === EntityType.PACMAN) {
            entity.dir = Direction.NONE;
         }
      }
      
      entity.pos.x = nx;
      entity.pos.y = ny;

      // Wrap around tunnel
      if (entity.pos.x < -TILE_SIZE) entity.pos.x = MAP_WIDTH * TILE_SIZE;
      if (entity.pos.x > MAP_WIDTH * TILE_SIZE) entity.pos.x = 0;
    }
  }

  private getOppositeDir(dir: Direction): Direction {
    switch(dir) {
      case Direction.UP: return Direction.DOWN;
      case Direction.DOWN: return Direction.UP;
      case Direction.LEFT: return Direction.RIGHT;
      case Direction.RIGHT: return Direction.LEFT;
      default: return Direction.NONE;
    }
  }

}
