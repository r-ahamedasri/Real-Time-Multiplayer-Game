require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const expect = require('chai');
const socket = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');

const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner.js');

const app = express();

// ---- security headers (helmet@3) ---------------------------------------
app.use(helmet.noSniff()); // X-Content-Type-Options: nosniff
app.use(helmet.xssFilter()); // X-XSS-Protection: 1; mode=block
app.use(helmet.noCache()); // no-store / no-cache / Pragma / Expires / Surrogate-Control
app.use(helmet.hidePoweredBy({ setTo: 'PHP 7.4.3' })); // fake X-Powered-By

// Newer Node versions removed res._headers, which the FCC test route
// (routes/fcctesting.js, not editable) relies on to report response headers.
app.use((req, res, next) => {
  if (typeof res._headers === 'undefined') {
    Object.defineProperty(res, '_headers', {
      get: () => res.getHeaders(),
      configurable: true,
    });
  }
  next();
});

app.use('/public', express.static(process.cwd() + '/public'));
app.use('/assets', express.static(process.cwd() + '/assets'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//For FCC testing purposes and enables user to connect from outside the hosting platform
app.use(cors({origin: '*'})); 

// Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  }); 

//For FCC testing purposes
fccTestingRoutes(app);
    
// 404 Not Found Middleware
app.use(function(req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

const portNum = process.env.PORT || 3000;

// Set up server and tests
const server = app.listen(portNum, () => {
  console.log(`Listening on port ${portNum}`);
  if (process.env.NODE_ENV==='test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (error) {
        console.log('Tests are not valid:');
        console.error(error);
      }
    }, 1500);
  }
});

// ---- multiplayer game --------------------------------------------------
// The server is authoritative: clients only send which keys are held, the
// server moves players, detects collisions and awards score.
const io = socket(server);

const WIDTH = 640;
const HEIGHT = 480;
const HUD_HEIGHT = 40; // top strip reserved for the HUD
const SPEED = 3; // pixels per tick
const TICK_MS = 1000 / 60;
const ITEM_VALUES = [1, 1, 1, 3, 3, 5];

const players = {}; // socket.id -> Player
const inputs = {}; // socket.id -> { up, down, left, right }
let item = null;

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

Promise.all([
  import('./public/Player.mjs'),
  import('./public/Collectible.mjs'),
]).then(([playerModule, collectibleModule]) => {
  const Player = playerModule.default;
  const Collectible = collectibleModule.default;

  const spawnItem = () => {
    item = new Collectible({
      x: rand(0, WIDTH - 20),
      y: rand(HUD_HEIGHT, HEIGHT - 20),
      value: ITEM_VALUES[rand(0, ITEM_VALUES.length - 1)],
      id: Date.now() + '-' + rand(0, 1e6),
    });
  };
  spawnItem();

  const snapshot = () => ({
    players: Object.values(players).map(({ id, x, y, score }) => ({ id, x, y, score })),
    item: item && { id: item.id, x: item.x, y: item.y, value: item.value },
  });

  io.on('connection', (sock) => {
    players[sock.id] = new Player({
      x: rand(0, WIDTH - 30),
      y: rand(HUD_HEIGHT, HEIGHT - 30),
      score: 0,
      id: sock.id,
    });
    inputs[sock.id] = { up: false, down: false, left: false, right: false };
    io.emit('state', snapshot());

    sock.on('input', (keys) => {
      if (!keys || typeof keys !== 'object') return;
      inputs[sock.id] = {
        up: keys.up === true,
        down: keys.down === true,
        left: keys.left === true,
        right: keys.right === true,
      };
    });

    sock.on('disconnect', () => {
      delete players[sock.id];
      delete inputs[sock.id];
      io.emit('state', snapshot());
    });
  });

  setInterval(() => {
    const ids = Object.keys(players);
    if (!ids.length) return;
    let changed = false;

    ids.forEach((id) => {
      const p = players[id];
      const keys = inputs[id];
      const { x, y } = p;

      ['up', 'down', 'left', 'right'].forEach((dir) => {
        if (keys[dir]) p.movePlayer(dir, SPEED);
      });
      // keep avatar inside the play area
      p.x = Math.max(0, Math.min(WIDTH - p.size, p.x));
      p.y = Math.max(HUD_HEIGHT, Math.min(HEIGHT - p.size, p.y));
      if (p.x !== x || p.y !== y) changed = true;

      if (item && p.collision(item)) {
        p.score += item.value;
        spawnItem();
        changed = true;
      }
    });

    if (changed) io.emit('state', snapshot());
  }, TICK_MS);
});

module.exports = app; // For testing
