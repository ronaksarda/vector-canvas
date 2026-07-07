import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const server = createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));

let strokes = [];

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  
  // Send the current drawing history to the new user
  socket.emit('init', strokes);
  
  // Broadcast live drawing points
  socket.on('draw_stroke', (data) => {
    strokes.push(data);
    socket.broadcast.emit('draw_stroke', data);
  });
  
  // Broadcast live cursor movements
  socket.on('cursor_move', (data) => {
    socket.broadcast.emit('cursor_move', { id: socket.id, ...data });
  });

  // Clear the board for everyone
  socket.on('clear_board', () => {
    strokes = [];
    io.emit('clear_board');
  });

  // Remove cursor when user leaves
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    io.emit('cursor_remove', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Socket.IO Whiteboard Server running on http://localhost:${PORT}`);
});
