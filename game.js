const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const questionElement = document.getElementById("question");
const leftChoice = document.getElementById("leftChoice");
const rightChoice = document.getElementById("rightChoice");
const restartButton = document.getElementById("restart");
const message = document.getElementById("message");

const width = canvas.width;
const height = canvas.height;
const groundY = 505;
const player = {
  x: 125,
  y: groundY - 78,
  size: 58,
  vx: 0,
  vy: 0,
  grounded: true,
  lane: -1
};
const gateTop = 230;
const gateWidth = 154;
const gateHeight = 275;
const gates = [
  {
    x: 455,
    laneX: 532,
    label: "A",
    sentence: "She go to school.",
    correct: false
  },
  {
    x: 780,
    laneX: 857,
    label: "B",
    sentence: "She goes to school.",
    correct: true
  }
];

let score = 0;
let active = true;
let targetGate = null;
let messageTimer;
let lastFrameTime = performance.now();
let resolving = false;
const keys = { left: false, right: false };

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#60a5fa");
  sky.addColorStop(0.58, "#93c5fd");
  sky.addColorStop(1, "#dbeafe");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,.78)";
  for (const [x, y, s] of [[115, 110, 1], [240, 72, 0.7], [660, 95, 1.2], [930, 145, 0.8]]) {
    ctx.beginPath();
    ctx.arc(x, y, 34 * s, Math.PI, 0);
    ctx.arc(x + 35 * s, y + 8 * s, 28 * s, Math.PI, 0);
    ctx.arc(x - 32 * s, y + 10 * s, 22 * s, Math.PI, 0);
    ctx.fill();
  }

  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(0, 330);
  ctx.lineTo(150, 210);
  ctx.lineTo(280, 330);
  ctx.lineTo(430, 175);
  ctx.lineTo(610, 335);
  ctx.lineTo(790, 205);
  ctx.lineTo(970, 340);
  ctx.lineTo(width, 275);
  ctx.lineTo(width, groundY);
  ctx.lineTo(0, groundY);
  ctx.fill();

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, groundY, width, 18);
}

function drawTrack() {
  ctx.strokeStyle = "rgba(148,163,184,.7)";
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 18]);
  ctx.beginPath();
  ctx.moveTo(0, groundY + 66);
  ctx.lineTo(width, groundY + 66);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, groundY - 10, width, 7);
}

function drawGate(gate, index) {
  const selected = targetGate === gate;
  ctx.save();
  ctx.shadowColor = selected ? "#fde047" : "rgba(15,23,42,.45)";
  ctx.shadowBlur = selected ? 28 : 16;
  ctx.fillStyle = index === 0 ? "#2563eb" : "#7c3aed";
  roundedRect(gate.x, gateTop, gateWidth, gateHeight, 22);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,.55)";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,.18)";
  roundedRect(gate.x + 18, gateTop + 18, gateWidth - 36, 68, 14);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "900 24px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(gate.label, gate.x + gateWidth / 2, gateTop + 63);
  ctx.font = "800 18px system-ui";
  drawWrappedText(gate.sentence, gate.x + gateWidth / 2, gateTop + 125, gateWidth - 28, 25);
  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.font = "800 16px system-ui";
  ctx.fillText("ENTER GATE", gate.x + gateWidth / 2, gateTop + 205);
  ctx.restore();
}

function drawWrappedText(text, centerX, startY, maxWidth, lineHeight) {
  const words = text.split(" ");
  const lines = [];
  let line = "";

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);

  lines.forEach((part, index) => ctx.fillText(part, centerX, startY + index * lineHeight));
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x + player.size / 2, player.y + player.size / 2);
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.arc(-2, -5, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(-9, -8, 4, 0, Math.PI * 2);
  ctx.arc(7, -8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-2, 1, 11, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.fillStyle = "#2563eb";
  roundedRect(-24, 23, 48, 25, 10);
  ctx.fill();
  ctx.restore();
}

function draw() {
  drawBackground();
  drawTrack();
  gates.forEach(drawGate);
  drawPlayer();
}

function showMessage(text) {
  clearTimeout(messageTimer);
  message.textContent = text;
  message.classList.add("show");
  messageTimer = setTimeout(() => message.classList.remove("show"), 900);
}

function choose(gateIndex) {
  if (!active) return;
  targetGate = gates[gateIndex];
  player.lane = gateIndex;
  active = false;
  resolving = false;
  showMessage("Approaching gate...");
}

function resolveGate() {
  if (resolving) return;
  resolving = true;
  const correct = targetGate.correct;
  score += correct ? 100 : 0;
  scoreElement.textContent = score;
  showMessage(correct ? "Correct! +100" : "Try again!");

  setTimeout(() => {
    targetGate = null;
    if (correct) {
      questionElement.textContent = "Great work! Level complete.";
      document.getElementById("prompt").querySelector("span").textContent = "Grammar gate cleared";
      leftChoice.disabled = true;
      rightChoice.disabled = true;
    } else {
      active = true;
      player.lane = -1;
      resolving = false;
    }
  }, 650);
}

function switchLane(direction) {
  if (!active || targetGate) return;
  const current = player.lane === -1 ? 0 : player.lane;
  player.lane = Math.max(0, Math.min(gates.length - 1, current + direction));
  targetGate = null;
}

function jump() {
  if (!active || !player.grounded) return;
  player.vy = -760;
  player.grounded = false;
}

function update(dt) {
  if (keys.left) switchLane(-1);
  if (keys.right) switchLane(1);

  let targetX = player.lane === -1
    ? player.x
    : gates[player.lane].laneX - player.size / 2;

  if (targetGate) {
    targetX = targetGate.laneX - player.size / 2;
  }

  const distance = targetX - player.x;
  const acceleration = 1850;
  const maxSpeed = 360;
  const deadZone = 1;

  if (Math.abs(distance) > deadZone) {
    const direction = Math.sign(distance);
    player.vx += direction * acceleration * dt;
    player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));
  } else {
    player.x = targetX;
    player.vx = 0;
  }

  player.x += player.vx * dt;
  if (Math.abs(distance) > deadZone) {
    const overshot = Math.sign(targetX - player.x) !== Math.sign(distance);
    if (overshot) {
      player.x = targetX;
      player.vx = 0;
    }
  }

  player.vy += 1900 * dt;
  player.y += player.vy * dt;
  const groundTop = groundY - player.size - 20;
  if (player.y >= groundTop) {
    player.y = groundTop;
    player.vy = 0;
    player.grounded = true;
  }

  if (targetGate && Math.abs(targetGate.laneX - (player.x + player.size / 2)) < 8) {
    resolveGate();
  }
}

function animate(time) {
  const dt = Math.min((time - lastFrameTime) / 1000, 0.033);
  lastFrameTime = time;
  update(dt);
  draw();
  requestAnimationFrame(animate);
}

function restart() {
  score = 0;
  active = true;
  targetGate = null;
  resolving = false;
  player.x = 125;
  player.y = groundY - player.size - 20;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.lane = -1;
  scoreElement.textContent = "0";
  questionElement.textContent = "Which sentence is grammatically correct?";
  document.getElementById("prompt").querySelector("span").textContent = "Choose the correct sentence";
  leftChoice.disabled = false;
  rightChoice.disabled = false;
  message.classList.remove("show");
}

leftChoice.addEventListener("click", () => choose(0));
rightChoice.addEventListener("click", () => choose(1));
restartButton.addEventListener("click", restart);
document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") keys.left = true;
  if (event.key === "ArrowRight") keys.right = true;
  if (event.key === " " || event.key === "ArrowUp" || event.key.toLowerCase() === "w") {
    event.preventDefault();
    jump();
  }
  if (event.key === "Enter" && player.lane >= 0) choose(player.lane);
});
document.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft") keys.left = false;
  if (event.key === "ArrowRight") keys.right = false;
});

requestAnimationFrame(animate);
