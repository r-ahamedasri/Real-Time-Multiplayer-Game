import Player from './Player.mjs';
import Collectible from './Collectible.mjs';

const socket = io();
const canvas = document.getElementById('game-window');
const context = canvas.getContext('2d');

const HUD_HEIGHT = 40;

let myId = null;
let players = [];
let item = null;

// ---- networking --------------------------------------------------------
socket.on('connect', () => {
  myId = socket.id;
});

socket.on('state', (state) => {
  players = state.players.map((p) => new Player(p));
  item = state.item ? new Collectible(state.item) : null;
});

// ---- input -------------------------------------------------------------
const keyToDir = {
  w: 'up', arrowup: 'up',
  s: 'down', arrowdown: 'down',
  a: 'left', arrowleft: 'left',
  d: 'right', arrowright: 'right',
};
const pressed = { up: false, down: false, left: false, right: false };

function setKey(e, isDown) {
  const dir = keyToDir[e.key.toLowerCase()];
  if (!dir) return;
  e.preventDefault(); // stop arrow keys scrolling the page
  if (pressed[dir] !== isDown) {
    pressed[dir] = isDown;
    socket.emit('input', pressed);
  }
}
window.addEventListener('keydown', (e) => setKey(e, true));
window.addEventListener('keyup', (e) => setKey(e, false));
window.addEventListener('blur', () => {
  Object.keys(pressed).forEach((k) => (pressed[k] = false));
  socket.emit('input', pressed);
});

// ---- rendering ---------------------------------------------------------
function colorFor(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h}, 70%, 55%)`;
}

function drawItem(it) {
  context.fillStyle = it.value >= 5 ? '#ff5fa2' : it.value >= 3 ? '#4cc9f0' : '#ffd23f';
  context.beginPath();
  context.arc(it.x + it.size / 2, it.y + it.size / 2, it.size / 2, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#111';
  context.font = '10px "Press Start 2P", monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(it.value, it.x + it.size / 2, it.y + it.size / 2 + 1);
}

function drawPlayer(p, isMe) {
  context.fillStyle = colorFor(p.id);
  context.fillRect(p.x, p.y, p.size, p.size);
  // eyes
  context.fillStyle = '#fff';
  context.fillRect(p.x + 7, p.y + 8, 6, 6);
  context.fillRect(p.x + 17, p.y + 8, 6, 6);
  context.fillStyle = '#111';
  context.fillRect(p.x + 9, p.y + 10, 3, 3);
  context.fillRect(p.x + 19, p.y + 10, 3, 3);
  if (isMe) {
    context.strokeStyle = '#fff';
    context.lineWidth = 2;
    context.strokeRect(p.x - 1, p.y - 1, p.size + 2, p.size + 2);
  }
}

function render() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#1b1b2f';
  context.fillRect(0, 0, canvas.width, canvas.height);

  // HUD
  context.fillStyle = '#10101e';
  context.fillRect(0, 0, canvas.width, HUD_HEIGHT);
  context.fillStyle = '#fff';
  context.font = '12px "Press Start 2P", monospace';
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.fillText('Controls: WASD / Arrows', 10, HUD_HEIGHT / 2);

  const me = players.find((p) => p.id === myId);
  if (me) {
    context.textAlign = 'right';
    context.fillText(`Score: ${me.score}  ${me.calculateRank(players)}`, canvas.width - 10, HUD_HEIGHT / 2);
  }

  if (item) drawItem(item);
  players.forEach((p) => drawPlayer(p, p.id === myId));

  requestAnimationFrame(render);
}
requestAnimationFrame(render);
