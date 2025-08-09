
# 3D Gamma Exposure Chart

A real-time 3D visualization of options gamma exposure using Alpaca Markets API data.

## Features

- **Real-time Options Data**: Live options chain data from Alpaca Markets
- **3D Gamma Surface**: Interactive WebGL-powered 3D visualization using Three.js
- **Black-Scholes Calculations**: Accurate gamma calculations with implied volatility
- **Performance Optimized**: Web Workers for heavy calculations, efficient rendering
- **Modern Stack**: Next.js 14, TypeScript, React Three Fiber, Tailwind CSS

## Architecture

```
├── src/
│   ├── app/              # Next.js App Router pages
│   ├── components/       # React components
│   ├── config/          # Application configuration
│   ├── lib/             # Core libraries and utilities
│   ├── types/           # TypeScript type definitions
│   └── workers/         # Web Workers for calculations
├── public/              # Static assets
└── docs/               # Documentation
```

## Prerequisites

- Node.js 18+ 
- Alpaca Markets API account (paper trading recommended)
- Modern browser with WebGL support

## Quick Start

1. **Clone and install dependencies**:
   ```bash
   git clone <repository-url>
   cd gamma-surface
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env
   # Edit .env with your Alpaca API credentials
   ```

3. **Start development server**:
   ```bash
   npm run dev
   ```

4. **Open browser** to `http://localhost:3000`

## Environment Variables

See `.env.example` for all configuration options. Required variables:

- `ALPACA_API_KEY`: Your Alpaca API key
- `ALPACA_SECRET_KEY`: Your Alpaca secret key  
- `ALPACA_BASE_URL`: API endpoint (use paper trading URL)

## Production Build

```bash
# Build the application
npm run build

# Start production server
npm start

# Or use PM2 for production deployment
npm install -g pm2
pm2 start npm --name "gamma-surface" -- start
```

## Development Workflow

```bash
# Run development server with hot reload
npm run dev

# Run linting
npm run lint

# Fix linting issues automatically
npm run lint -- --fix

# Type checking
npx tsc --noEmit

# Full quality check (recommended before committing)
npm run lint && npx tsc --noEmit && npm run build
```

## Technical Details

### Gamma Calculation
Uses Black-Scholes model with implied volatility estimation. Calculations are performed in Web Workers to maintain UI responsiveness.

### 3D Visualization  
- React Three Fiber for Three.js integration
- Perceptually uniform color mapping for gamma intensity
- Interactive controls (zoom, pan, rotate)
- Optimized geometry updates using typed arrays

### Data Pipeline
- Rate-limited Alpaca API integration
- Data quality filtering (volume, open interest thresholds)
- Real-time updates via configurable refresh intervals
- Exponential backoff retry logic

## Contributing

1. Fork the repository
2. Create a feature branch
3. Run tests: `npm test`
4. Run linting: `npm run lint`
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Disclaimer

This software is for educational and research purposes only. It is not intended for live trading. Use at your own risk. The authors are not responsible for any financial losses.
