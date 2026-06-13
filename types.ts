export enum EntityType {
  PACMAN = 'PACMAN',
  GHOST = 'GHOST'
}

export enum GhostState {
  SCATTER = 'SCATTER',
  CHASE = 'CHASE',
  FRIGHTENED = 'FRIGHTENED',
  EATEN = 'EATEN',
  KILLING = 'KILLING'
}

export enum Direction {
  NONE = 'NONE',
  UP = 'UP',
  DOWN = 'DOWN',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT'
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  type: EntityType;
  pos: Vector2; // logical position in pixels
  gridPos: Vector2; // grid index
  dir: Direction;
  nextDir: Direction;
  speed: number;
}

export interface Ghost extends Entity {
  type: EntityType.GHOST;
  color: string;
  state: GhostState;
  homeTarget: Vector2;
}

export interface PacMan extends Entity {
  type: EntityType.PACMAN;
}

export enum GamePhase {
  SETUP = 'SETUP',
  PLAYING = 'PLAYING',
  ANIMATING_KILL = 'ANIMATING_KILL',
  GAME_OVER = 'GAME_OVER'
}

export enum ControlMode {
  PLAYER = 'PLAYER',
  AI = 'AI'
}

export interface GameState {
  phase: GamePhase;
  controlMode: ControlMode;
  tick: number;
  score: number;
  pelletsRemaining: number;
  pacman: PacMan;
  ghosts: Ghost[];
  grid: number[][]; // Dynamic grid (e.g. tracking eaten pellets)
  killAnimationTicks: number;
  killerGhostId: string | null;
  frightenedTicksRemaining: number;
  lives: number;
  level: number;
  ghostEatMultiplier: number;
}
