const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreElement = document.getElementById("score");
const timerElement = document.getElementById("timer");
const speedElement = document.getElementById("speed");
const questionElement = document.getElementById("question");
const leftChoice = document.getElementById("leftChoice");
const rightChoice = document.getElementById("rightChoice");
const thirdChoice = document.getElementById("thirdChoice");
const restartButton = document.getElementById("restart");
const message = document.getElementById("message");
const tutorial = document.getElementById("tutorial");
const startGameButton = document.getElementById("startGame");
const completion = document.getElementById("completion");
const completionSummary = document.getElementById("completionSummary");
const finalScore = document.getElementById("finalScore");
const completedChallenges = document.getElementById("completedChallenges");
const hazardHitsElement = document.getElementById("hazardHits");
const playAgainButton = document.getElementById("playAgain");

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
  { x: 330, laneX: 407, label: "A" },
  { x: 473, laneX: 550, label: "B" },
  { x: 616, laneX: 693, label: "C" }
];
const hazards = [
  { x: 300, y: groundY - 42, width: 46, height: 42, speed: 78, minX: 245, maxX: 390 },
  { x: 680, y: groundY - 34, width: 38, height: 34, speed: 92, minX: 625, maxX: 735, phase: Math.PI },
  { x: 950, y: groundY - 48, width: 52, height: 48, speed: 68, minX: 910, maxX: 1010 }
];

const challenges = [
  {
    category: "Present Tense",
    prompt: "Which sentence uses present tense?",
    options: ["She writes a letter.", "She wrote a letter.", "She writing a letter."],
    correctIndex: 0,
    explanation: "Writes describes an action happening now."
  },
  {
    category: "Past Tense",
    prompt: "Which sentence uses past tense?",
    options: ["They will visit us.", "They visited us.", "They visits us."],
    correctIndex: 1,
    explanation: "Visited shows an action completed in the past."
  },
  {
    category: "Future Tense",
    prompt: "Which sentence uses future tense?",
    options: ["I am reading.", "I will read.", "I reads."],
    correctIndex: 1,
    explanation: "Will read describes an action that has not happened yet."
  }
];

let score = 0;
let active = true;
let targetGate = null;
let messageTimer;
let lastFrameTime = performance.now();
let resolving = false;
let timeRemaining = 60;
let timerStarted = false;
let timerId = null;
let gameStarted = false;
let challengeIndex = 0;
let hazardCooldown = 0;
let completedChallengeCount = 0;
let hazardHits = 0;
const keys = { left: false, right: false };
const challengeTimeLimits = [60, 50, 40];
const speedMultiplier = () => 1 + challengeIndex * 0.25;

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

function drawHazards() {
  hazards.forEach((hazard) => {
    ctx.save();
    ctx.shadowColor = "rgba(251, 113, 133, 0.7)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#e11d48";
    roundedRect(hazard.x, hazard.y, hazard.width, hazard.height, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fecdd3";
    ctx.beginPath();
    ctx.moveTo(hazard.x + 8, hazard.y + 11);
    ctx.lineTo(hazard.x + hazard.width / 2, hazard.y + 5);
    ctx.lineTo(hazard.x + hazard.width - 8, hazard.y + 11);
    ctx.fill();
    ctx.restore();
  });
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
  drawWrappedText(gates[index].sentence, gate.x + gateWidth / 2, gateTop + 125, gateWidth - 28, 25);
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
  drawHazards();
  gates.forEach(drawGate);
  drawPlayer();
}

function showMessage(text) {
  clearTimeout(messageTimer);
  message.textContent = text;
  message.classList.add("show");
  messageTimer = setTimeout(() => message.classList.remove("show"), 900);
}

function loadChallenge() {
  const challenge = challenges[challengeIndex];
  gates[0].sentence = challenge.options[0];
  gates[1].sentence = challenge.options[1];
  gates[0].correct = challenge.correctIndex === 0;
  gates[1].correct = challenge.correctIndex === 1;
  leftChoice.textContent = `A · ${challenge.options[0]}`;
  rightChoice.textContent = `B · ${challenge.options[1]}`;
  thirdChoice.textContent = `C · ${challenge.options[2]}`;
  questionElement.textContent = challenge.prompt;
  document.getElementById("prompt").querySelector("span").textContent =
    `${challenge.category} · Challenge ${challengeIndex + 1} of ${challenges.length}`;
  timeRemaining = challengeTimeLimits[challengeIndex];
  timerElement.textContent = timeRemaining;
  timerElement.classList.remove("time-up");
  speedElement.textContent = `${speedMultiplier().toFixed(1)}×`;
}

function startTimer() {
  if (timerStarted) return;
  timerStarted = true;
  timerId = setInterval(() => {
    if (!active || resolving) return;
    timeRemaining = Math.max(0, timeRemaining - 1);
    timerElement.textContent = timeRemaining;
    if (timeRemaining === 10) {
      timerElement.classList.add("time-up");
      showMessage("10 seconds remaining!");
    }

    if (timeRemaining === 0) finishLevel(false, "Time's up!");
  }, 1000);
}

function finishLevel(completed, finalMessage) {
  clearInterval(timerId);
  timerStarted = false;
  active = false;
  targetGate = null;
  resolving = false;
  leftChoice.disabled = true;
  rightChoice.disabled = true;
  thirdChoice.disabled = true;
  questionElement.textContent = completed ? "Level complete!" : "Level finished";
  document.getElementById("prompt").querySelector("span").textContent = finalMessage;
  showMessage(finalMessage);
  completionSummary.textContent = completed
    ? "You cleared every present, past, and future tense gate."
    : "The timer expired. Review the rules and try again!";
  finalScore.textContent = score;
  completedChallenges.textContent = `${completedChallengeCount} / ${challenges.length}`;
  hazardHitsElement.textContent = hazardHits;
  completion.classList.remove("hidden");
}

function choose(gateIndex) {
  if (!gameStarted || !active) return;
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
  const challenge = challenges[challengeIndex];
  score = Math.max(0, score + (correct ? 100 : -25));
  scoreElement.textContent = score;
  showMessage(correct ? `Correct! +100 — ${challenge.explanation}` : `Incorrect! −25 — ${challenge.explanation}`);

  setTimeout(() => {
    targetGate = null;
    if (correct) {
      challengeIndex += 1;
      completedChallengeCount += 1;
      if (challengeIndex >= challenges.length) {
        finishLevel(true, "Grammar challenge complete!");
      } else {
        active = true;
        player.lane = -1;
        resolving = false;
        loadChallenge();
      }
    } else {
      active = true;
      player.lane = -1;
      resolving = false;
    }
  }, 650);
}

function switchLane(direction) {
  if (!gameStarted || !active || targetGate) return;
  const current = player.lane === -1 ? 0 : player.lane;
  player.lane = Math.max(0, Math.min(gates.length - 1, current + direction));
  targetGate = null;
}

function jump() {
  if (!gameStarted || !active || !player.grounded) return;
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
  const maxSpeed = 360 * speedMultiplier();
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

  hazards.forEach((hazard) => {
    hazard.x += hazard.speed * speedMultiplier() * dt * (hazard.direction || 1);
    if (hazard.x <= hazard.minX) {
      hazard.x = hazard.minX;
      hazard.direction = 1;
    } else if (hazard.x + hazard.width >= hazard.maxX) {
      hazard.x = hazard.maxX - hazard.width;
      hazard.direction = -1;
    }
  });

  hazardCooldown = Math.max(0, hazardCooldown - dt);
  if (hazardCooldown === 0) {
    const hit = hazards.some((hazard) => {
      const horizontalOverlap =
        player.x + player.size > hazard.x &&
        player.x < hazard.x + hazard.width;
      const verticalOverlap =
        player.y + player.size > hazard.y &&
        player.y < hazard.y + hazard.height;
      return horizontalOverlap && verticalOverlap;
    });
    if (hit) {
      score = Math.max(0, score - 15);
      scoreElement.textContent = score;
      hazardCooldown = 1.2;
      hazardHits += 1;
      player.x = Math.max(40, player.x - 70);
      showMessage("Hazard hit! -15");
    }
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
  clearInterval(timerId);
  score = 0;
  active = true;
  targetGate = null;
  resolving = false;
  challengeIndex = 0;
  hazardCooldown = 0;
  completedChallengeCount = 0;
  hazardHits = 0;
  hazards.forEach((hazard, index) => {
    hazard.x = index === 0 ? 300 : index === 1 ? 680 : 950;
    hazard.direction = index === 1 ? -1 : 1;
  });
  timeRemaining = 60;
  timerStarted = false;
  timerElement.textContent = "60";
  speedElement.textContent = "1.0×";
  timerElement.classList.remove("time-up");
  player.x = 125;
  player.y = groundY - player.size - 20;
  player.vx = 0;
  player.vy = 0;
  player.grounded = true;
  player.lane = -1;
  scoreElement.textContent = "0";
  loadChallenge();
  leftChoice.disabled = false;
  rightChoice.disabled = false;
  thirdChoice.disabled = false;
  message.classList.remove("show");
  completion.classList.add("hidden");
}

startGameButton.addEventListener("click", () => {
  gameStarted = true;
  tutorial.classList.add("hidden");
  startTimer();
});
loadChallenge();
leftChoice.addEventListener("click", () => choose(0));
rightChoice.addEventListener("click", () => choose(1));
thirdChoice.addEventListener("click", () => choose(2));
restartButton.addEventListener("click", restart);
playAgainButton.addEventListener("click", restart);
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
