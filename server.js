const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Chess } = require("chess.js");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const rooms = new Map();

app.use(express.static("public"));
app.get("/health", (_req, res) => res.json({ ok: true }));

function makeCode() {
  let code;
  do {
    code = "ULIS-" + crypto.randomInt(1000, 10000);
  } while (rooms.has(code));
  return code;
}

io.on("connection", (socket) => {
  socket.on("createRoom", ({ nickname } = {}, done = () => {}) => {
    const name = String(nickname || "Joueur blanc").trim().slice(0, 18);
    const code = makeCode();
    const room = {
      code,
      game: new Chess(),
      players: { w: { id: socket.id, nickname: name }, b: null }
    };
    rooms.set(code, room);
    socket.join(code);
    socket.data.room = code;
    socket.data.color = "w";
    done({ ok: true, code, color: "w", fen: room.game.fen(), players: room.players });
    io.to(code).emit("roomUpdate", { players: room.players });
  });

  socket.on("joinRoom", ({ code, nickname } = {}, done = () => {}) => {
    const cleanCode = String(code || "").trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) return done({ ok: false, error: "Code introuvable. Vérifie le code avec ton camarade." });
    if (room.players.b) return done({ ok: false, error: "Cette partie a déjà deux joueurs." });
    const name = String(nickname || "Joueur noir").trim().slice(0, 18);
    room.players.b = { id: socket.id, nickname: name };
    socket.join(cleanCode);
    socket.data.room = cleanCode;
    socket.data.color = "b";
    done({ ok: true, code: cleanCode, color: "b", fen: room.game.fen(), players: room.players });
    io.to(cleanCode).emit("roomUpdate", { players: room.players });
  });

  socket.on("makeMove", ({ from, to, promotion } = {}, done = () => {}) => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return done({ ok: false, error: "La partie n'existe plus." });
    if (room.game.turn() !== socket.data.color) return done({ ok: false, error: "Ce n'est pas ton tour." });
    try {
      const move = room.game.move({ from, to, promotion: promotion || "q" });
      if (!move) return done({ ok: false, error: "Déplacement impossible." });
      const state = { fen: room.game.fen(), lastMove: { from: move.from, to: move.to }, players: room.players };
      io.to(code).emit("gameState", state);
      done({ ok: true });
    } catch (_err) {
      done({ ok: false, error: "Déplacement impossible." });
    }
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    for (const color of ["w", "b"]) {
      if (room.players[color]?.id === socket.id) room.players[color] = null;
    }
    if (!room.players.w && !room.players.b) {
      rooms.delete(code);
    } else {
      io.to(code).emit("roomUpdate", { players: room.players, message: "Un joueur s'est déconnecté." });
    }
  });
});

server.listen(PORT, () => console.log(`ULIS ÉCHECS lancé sur le port ${PORT}`));