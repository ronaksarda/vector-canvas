# Vector Canvas v2

A high-performance, real-time collaborative vector whiteboard application. It utilizes native HTML5 Canvas drawing engines and Socket.IO for near-zero-latency stroke and cursor broadcasts. It features dark/light mode toggles, color swatches with dynamic popover picker, and live-scaling brush size controls.

## Key Features

- **Collaborative Real-time Drawing**: Instantly see your team's drawings and strokes render at 60fps.
- **Teardrop Cursor Tracking**: Shows name tags and coordinates for all active collaborators.
- **Custom Spectrum Picker**: Customized color spectrum canvas popover that avoids standard browser OS pickers.
- **Twin Color Themes**: Seamless Dark & Light mode toggle with smooth visual transitions and color translation logic.
- **Responsive Layout**: Designed for mobile browsers and wide display monitors down to 320px width.

---

## Tech Stack

- **Language**: JavaScript (ES Modules, Node.js 18+)
- **Server Framework**: Express 5
- **Real-time Networking**: Socket.IO 4
- **Graphics Engine**: HTML5 Canvas 2D Rendering Context API
- **Fonts**: Space Grotesk & JetBrains Mono (via Google Fonts)
- **Deployment**: Render, Railway, Fly.io, or VPS (any standard Node.js runtime environment supporting WebSockets)

---

## Prerequisites

To run this application locally, you will need:

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

---

## Getting Started

Follow these steps to run the whiteboard application on your local machine.

### 1. Clone the Repository
```bash
git clone <repository-url>
cd whiteboard
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Start the Server
```bash
npm start
```
This boots up the server on port `3000`.

### 4. Open in the Browser
Open your browser and navigate to:
[http://localhost:3000](http://localhost:3000)

To test collaboration, open a second browser window side-by-side!

---

## Architecture

### Directory Structure
```text
whiteboard/
├── package.json         # Dependency configuration & start scripts
├── server.js            # Node.js + Express + Socket.IO server backend
├── index.html           # Frontend layout and DOM outline
├── style.css            # Responsive typography, mode variables & styling
└── main.js              # Drawing canvas controllers & Socket.IO listeners
```

### Data Flow & Request Lifecycle
```text
[Local Canvas Input] ──> Render Locally ──> emit('draw_stroke') ──> [Express/Socket.IO Server]
                                                                            │
                                                                   Broadcasts to Peers
                                                                            │
                                                                            ▼
[Remote Canvas Renderer] <── drawStrokeSegment() <── on('draw_stroke') ◄────┘
```

1. **Connection**: When a client loads the page, they connect to the server via WebSockets. The server triggers the `init` event and sends the full in-memory history of drawing segments (`strokes`).
2. **Local Drawing**: Clicking/dragging on the canvas draws lines locally and sends the stroke segments (`{ x0, y0, x1, y1, color, size }`) to the backend.
3. **Broadcasting**: The server pushes the segment to all other connected sockets.
4. **Cursors**: Moving the pointer broadcasts the coordinates to trigger custom CSS `translate(x, y)` teardrop rendering on other peers.

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT`   | The port on which the Express server runs | `3000`  |

---

## Available Scripts

| Script | Command | Description |
|--------|---------|-------------|
| **Start** | `npm start` | Launches the backend server via `node server.js` |

---

## Deployment

Because this project is a stateful Node.js server using persistent WebSockets (`socket.io`), it **cannot** be hosted on static/serverless providers like Vercel or Netlify.

### Deploying to Render.com (Recommended Free Tier)
1. Create a free account on [Render](https://render.com/).
2. Push your code to a GitHub repository.
3. Click **New +** -> **Web Service**.
4. Link your GitHub repository.
5. Set:
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
6. Click **Deploy**.

### Deploying to Railway.app
1. Go to [Railway](https://railway.app/).
2. Click **New Project** -> **Deploy from GitHub repo**.
3. Railway automatically parses the `package.json` file and starts the server.

---

## Troubleshooting

### "Connecting..." Status stays stuck
- **Reason**: The browser cannot connect to the Socket.IO server.
- **Solution**: Ensure you opened `http://localhost:3000` instead of opening the `index.html` file directly using your IDE's "Live Server" (which runs on port 5500 and lacks the Socket.IO server connection).

### EADDRINUSE: Address already in use
- **Reason**: Another process is already running on port 3000.
- **Solution**: Change the port by starting the server with a custom port variable, or close the other running node process:
  ```bash
  PORT=4000 npm start
  ```

### Eraser lines appearing as visible streaks
- **Reason**: The other client is in a different theme (Light mode eraser uses `#eef0f6` while Dark mode uses `#14151f`).
- **Solution**: A built-in theme translator intercepts all eraser colors and translates them to your current theme's paper color, so they always act as a background erase. Ensure both browsers have active JS runtimes running.
