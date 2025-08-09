
/**
 * Application constants
 */

// Financial constants
export const RISK_FREE_RATE = 0.05; // 5% annual risk-free rate
export const TRADING_DAYS_PER_YEAR = 252;

// Visualization constants
export const GAMMA_SURFACE_RESOLUTION = 50; // Grid resolution for 3D surface
export const MIN_VOLUME_THRESHOLD = 10;
export const MIN_OPEN_INTEREST_THRESHOLD = 100;

// Color mapping
export const GAMMA_COLOR_SCALE = {
  positive: '#00ff00', // Green for positive gamma
  negative: '#ff0000', // Red for negative gamma
  neutral: '#ffff00',  // Yellow for neutral
} as const;

// WebSocket/API constants
export const API_TIMEOUT_MS = 10000;
export const WEBSOCKET_RECONNECT_DELAY = 5000;
export const MAX_WEBSOCKET_RECONNECTS = 5;

// Performance constants
export const RENDER_THROTTLE_MS = 16; // ~60 FPS
export const CALCULATION_BATCH_SIZE = 1000;
