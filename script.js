const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// Tracks
const leftAudio = document.getElementById('leftAudio');
const rightAudio = document.getElementById('rightAudio');

// Media sources
const leftTrackNode = audioCtx.createMediaElementSource(leftAudio);
const rightTrackNode = audioCtx.createMediaElementSource(rightAudio);

// MAIN OUTPUTS (master channel → left headphone channel)
const leftMainGain = audioCtx.createGain();
const leftMainPan = new StereoPannerNode(audioCtx, { pan: -1 });
leftMainGain.connect(leftMainPan).connect(audioCtx.destination);
leftTrackNode.connect(leftMainGain);

const rightMainGain = audioCtx.createGain();
const rightMainPan = new StereoPannerNode(audioCtx, { pan: -1 });
rightMainGain.connect(rightMainPan).connect(audioCtx.destination);
rightTrackNode.connect(rightMainGain);

// MONITORS (cue → right headphone channel)
const leftMonitorGain = audioCtx.createGain();
const leftMonitorPan = new StereoPannerNode(audioCtx, { pan: 1 });
leftMonitorGain.connect(leftMonitorPan).connect(audioCtx.destination);
leftTrackNode.connect(leftMonitorGain);

const rightMonitorGain = audioCtx.createGain();
const rightMonitorPan = new StereoPannerNode(audioCtx, { pan: 1 });
rightMonitorGain.connect(rightMonitorPan).connect(audioCtx.destination);
rightTrackNode.connect(rightMonitorGain);

// Headphone buttons
function setupHeadphoneButton(btn, monitorGain) {
  let active = false;
  function updateState() {
    monitorGain.gain.value = active ? 1 : 0;
    btn.classList.toggle("active", active);
  }
  btn.addEventListener("click", () => { active = !active; updateState(); });
  updateState();
}
setupHeadphoneButton(document.getElementById("leftHeadphone"), leftMonitorGain);
setupHeadphoneButton(document.getElementById("rightHeadphone"), rightMonitorGain);

// Smooth Vinyl Animation
let leftVinylRotation = 0;
let rightVinylRotation = 0;
let leftVinylSpeed = 0;
let rightVinylSpeed = 0;

const leftVinyl = document.getElementById("leftVinyl");
const rightVinyl = document.getElementById("rightVinyl");

function animateVinylSmooth() {
  const leftTarget = leftAudio.paused ? 0 : 1;
  const rightTarget = rightAudio.paused ? 0 : 1;

  leftVinylSpeed += (leftTarget - leftVinylSpeed) * 0.1;
  rightVinylSpeed += (rightTarget - rightVinylSpeed) * 0.1;

  leftVinylRotation += 0.5 * leftVinylSpeed * leftAudio.playbackRate;
  rightVinylRotation += 0.5 * rightVinylSpeed * rightAudio.playbackRate;

  leftVinyl.style.transform = `rotate(${leftVinylRotation}deg)`;
  rightVinyl.style.transform = `rotate(${rightVinylRotation}deg)`;

  requestAnimationFrame(animateVinylSmooth);
}
animateVinylSmooth();

// Play buttons
function setupPlayButton(btn, track) {
  btn.addEventListener("click", async () => {
    await audioCtx.resume();
    if (track.paused) track.play();
    else track.pause();
  });
  track.addEventListener("play", () => btn.classList.add("active"));
  track.addEventListener("pause", () => btn.classList.remove("active"));
  track.addEventListener("ended", () => btn.classList.remove("active"));
}
setupPlayButton(document.getElementById("toggleLeft"), leftAudio);
setupPlayButton(document.getElementById("toggleRight"), rightAudio);

// Smooth crossfader
function crossfadeCurve(value) {
  const leftVal = Math.cos(value * 0.5 * Math.PI);
  const rightVal = Math.sin(value * 0.5 * Math.PI);
  return [leftVal, rightVal];
}
const crossfader = document.getElementById('crossfader');
crossfader.addEventListener('input', () => {
  const [l, r] = crossfadeCurve(parseFloat(crossfader.value));
  leftMainGain.gain.value = l;
  rightMainGain.gain.value = r;
});
const [initialLeftGain, initialRightGain] = crossfadeCurve(parseFloat(crossfader.value));
leftMainGain.gain.value = initialLeftGain;
rightMainGain.gain.value = initialRightGain;

// Back buttons
document.getElementById('leftBack').addEventListener('click', () => { leftAudio.currentTime = 0; });
document.getElementById('rightBack').addEventListener('click', () => { rightAudio.currentTime = 0; });

// Nudging
function addNudge(track, backBtn, forwardBtn) {
  const normal = 1.0, faster = 1.05, slower = 0.95;
  backBtn.addEventListener('mousedown', () => track.playbackRate = slower);
  forwardBtn.addEventListener('mousedown', () => track.playbackRate = faster);
  backBtn.addEventListener('mouseup', () => track.playbackRate = normal);
  forwardBtn.addEventListener('mouseup', () => track.playbackRate = normal);
  backBtn.addEventListener('mouseleave', () => track.playbackRate = normal);
  forwardBtn.addEventListener('mouseleave', () => track.playbackRate = normal);
}
addNudge(leftAudio, document.getElementById('leftNudgeBack'), document.getElementById('leftNudgeForward'));
addNudge(rightAudio, document.getElementById('rightNudgeBack'), document.getElementById('rightNudgeForward'));

// --- INSTRUCTION AUDIO ---
const instructionAudio = new Audio();
const instructionSource = audioCtx.createMediaElementSource(instructionAudio);
const instructionGain = audioCtx.createGain();
instructionGain.gain.value = 1;
instructionSource.connect(instructionGain).connect(audioCtx.destination);

let currentInstructionIndex = -1;
let instructionsEnabled = true; // toggle flag

// Toggle button for instructions
const instructionToggle = document.getElementById("instructionToggle");
instructionToggle.addEventListener("click", () => {
  instructionsEnabled = !instructionsEnabled;
  instructionToggle.textContent = instructionsEnabled ? "Instructions: ON" : "Instructions: OFF";
  if (!instructionsEnabled) {
    instructionAudio.pause();
    currentInstructionIndex = -1;
  }
});

// --- TASK HIGHLIGHTING + PLAY INSTRUCTIONS ---
const tasks = document.querySelectorAll(".task");
function updateTasks() {
  const t = leftAudio.currentTime;
  let activeTaskIndex = -1;

  tasks.forEach((task, idx) => {
    const start = parseFloat(task.dataset.start);
    const end = parseFloat(task.dataset.end);
    const isActive = t >= start && t < end;
    task.classList.toggle("active", isActive);
    if (isActive) activeTaskIndex = idx;
  });

  if (
    instructionsEnabled &&
    activeTaskIndex !== -1 &&
    activeTaskIndex !== currentInstructionIndex
  ) {
    // ✅ Check if it's the first instruction
    if (activeTaskIndex === 0 && t < 3) {
      // Don't play yet — wait until 3 seconds into the track
    } else {
      currentInstructionIndex = activeTaskIndex;
      const instructionFile = `instruction${activeTaskIndex + 1}.mp3`;
      instructionAudio.pause();
      instructionAudio.currentTime = 0;
      instructionAudio.src = instructionFile;
      instructionAudio.play().catch(err => console.error("Instruction play error:", err));
    }
  }

  requestAnimationFrame(updateTasks);
}
updateTasks();


// Timers
const leftTimer = document.getElementById('leftTimer');
const rightTimer = document.getElementById('rightTimer');
function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
function updateTimers() {
  leftTimer.textContent = formatTime(leftAudio.currentTime);
  rightTimer.textContent = formatTime(rightAudio.currentTime);
  requestAnimationFrame(updateTimers);
}
updateTimers();
