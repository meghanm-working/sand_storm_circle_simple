/* sketch.js
   p5.js particle system
   - WEBGL canvas 1080x1920
   - ~120k tiny particles (dust-like by default)
   - particles attracted to noisy circular form
   - gradients + colours follow group sliders
   - force controlled by slider
   - z positions fixed (sliders no longer affect depth)
*/

let canvasWidth = 1920;
let canvasHeight = 1080;

let particles = [];
let MAX_PARTICLES = 120000000;
let groups = 4;

let gradients = {};
let sliders = {};
let particleSizeSlider, particleVolumeSlider, forceSlider;
let exportBtn;

let form = {
  baseRadius: null,
  detail: 360,
  noiseScale: 0.6,
  noiseAmp: 120,
  timeSpeed: 0.35
};

function setup() {
  const canvas = createCanvas(canvasWidth, canvasHeight, WEBGL);
  canvas.parent('p5-container');

  // store DOM elements
  sliders.hormone_health = select('#hormone_health');
  sliders.movement = select('#movement');
  sliders.weight = select('#weight');
  sliders.sleep = select('#sleep');
  particleSizeSlider = select('#particle_size');
  particleVolumeSlider = select('#particle_volume');
  forceSlider = select('#force_strength');
  exportBtn = select('#export_canvas_button');

  exportBtn.mousePressed(() => saveCanvas('particle_canvas', 'png'));

  // gradients arrays
  gradients.hormone_health = ['#FEF4F2', '#FDB4C0', '#A92753', '#62050F'];
  gradients.movement = ['#FEF4F2', '#FCDEA2', '#EAD061', '#C4D44D'];
  gradients.weight = ['#FEF4F2', '#FDD6E9', '#FEC1FD', '#9DC0FF'];
  gradients.sleep = ['#FEF4F2', '#AFC3C5', '#4877BD', '#032930'];

  // form radius (60% of the canvas size)
  let d = min(canvasWidth, canvasHeight) * 0.6;
  form.baseRadius = d / 2;

  
  particleSizeSlider.value(0.003);     // dust-like tiny particles
  particleVolumeSlider.value(1200000); // very dense cloud

  // initial particle volume
  MAX_PARTICLES = int(particleVolumeSlider.value());
  initParticles(MAX_PARTICLES);

  noStroke();
  strokeCap(SQUARE);
}

function initParticles(n) {
  particles = [];
  for (let i = 0; i < n; i++) {
    let group = i % groups;
    particles.push({
      id: i,
      group: group,
      x: random(-canvasWidth / 2, canvasWidth / 2),
      y: random(-canvasHeight / 2, canvasHeight / 2),
      z: random(-1000, 0), // fixed random z depth
      vx: 0,
      vy: 0,
      vz: 0,
      noiseSeedX: random(10000),
      noiseSeedY: random(20000),
      noiseSeedZ: random(30000)
    });
  }
}

function draw() {
  background('#FDF2F0'); 

  // sync particle count if slider changed
  let desiredCount = int(particleVolumeSlider.value());
  if (desiredCount !== particles.length) {
    initParticles(desiredCount);
  }

  let pSize = float(particleSizeSlider.value());

  // slider values normalized
  let tVals = {
    hormone_health: sliders.hormone_health.value() / 100,
    movement: sliders.movement.value() / 100,
    weight: sliders.weight.value() / 100,
    sleep: sliders.sleep.value() / 100
  };

  // force strength from slider (0..100 mapped to 0..1)
  let forceStrength = forceSlider.value() / 100;

  push();
  for (let p of particles) {
    let groupKey = getGroupKey(p.group);
    let t = tVals[groupKey];

    // roaming noise for wandering motion
    let time = millis() * 0.00005;
    let nx = noise(p.noiseSeedX + time * 0.6, p.id * 0.0001);
    let ny = noise(p.noiseSeedY + time * 0.6, p.id * 0.0002);

    let noiseX = map(nx, 0, 1, -canvasWidth / 2, canvasWidth / 2);
    let noiseY = map(ny, 0, 1, -canvasHeight / 2, canvasHeight / 2);

    p.x = lerp(p.x, noiseX, 0.01 + random(0, 0.01));
    p.y = lerp(p.y, noiseY, 0.01 + random(0, 0.01));

    // apply force if > 0
    if (forceStrength > 0) {
      let angle = atan2(p.y, p.x);
      let rad = formRadiusAtAngle(angle, millis() * 0.001 * form.timeSpeed);
      let tx = cos(angle) * rad;
      let ty = sin(angle) * rad;

      let dx = tx - p.x;
      let dy = ty - p.y;

      // scale attraction by group slider * forceStrength
      let k = 0.02 * forceStrength;
      p.vx += dx * (k * t);
      p.vy += dy * (k * t);

      // jitter
      p.vx += random(-0.02, 0.02) * (1 - t * forceStrength);
      p.vy += random(-0.02, 0.02) * (1 - t * forceStrength);
    }

    // velocity + damping
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.92;
    p.vy *= 0.92;

    // bounds
    let marginX = canvasWidth / 2;
    let marginY = canvasHeight / 2;
    p.x = constrain(p.x, -marginX, marginX);
    p.y = constrain(p.y, -marginY, marginY);

    // color
    let col = colorFromGradient(gradients[groupKey], t);
    let alpha = map(p.z, -1000, 100, 60, 255);
    alpha = constrain(alpha, 40, 255);

    stroke(red(col), green(col), blue(col), alpha);
    strokeWeight(pSize);
    point(p.x, p.y, p.z);
  }
  pop();
}

function getGroupKey(groupIndex) {
  switch (groupIndex) {
    case 0: return 'hormone_health';
    case 1: return 'movement';
    case 2: return 'weight';
    case 3: return 'sleep';
    default: return 'hormone_health';
  }
}

function formRadiusAtAngle(angle, t) {
  let u = (angle + PI) / TWO_PI;
  let n = noise(u * form.detail * form.noiseScale + t, 0) - 0.5;
  let n2 = noise(u * form.detail * form.noiseScale * 0.4 + t * 1.3, 10) - 0.5;
  let combined = (n * 0.7 + n2 * 0.3);
  return form.baseRadius + combined * form.noiseAmp;
}

function colorFromGradient(stops, t) {
  t = constrain(t, 0, 1);
  let n = stops.length;
  if (n === 1) return color(stops[0]);

  let step = 1 / (n - 1);
  let idx = floor(t / step);
  idx = constrain(idx, 0, n - 2);
  let localT = map(t, idx * step, (idx + 1) * step, 0, 1);
  let c1 = color(stops[idx]);
  let c2 = color(stops[idx + 1]);
  return lerpColor(c1, c2, localT);
}

function drawFormOutline() {
  push();
  noFill();
  stroke(200, 50);
  strokeWeight(1);
  beginShape();
  let steps = 2000;
  for (let i = 0; i < steps; i++) {
    let a = map(i, 0, steps, -PI, PI);
    let r = formRadiusAtAngle(a, millis() * 0.001 * form.timeSpeed);
    vertex(cos(a) * r, sin(a) * r);
  }
  endShape(CLOSE);
  pop();
}
