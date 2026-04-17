// brightness mirror with character images and scale() zoom (high-quality)
let myvideo;
let vScale;
let gs = []; // original high-res character images (not resized)

// zoom state
let zoomActive = false;
let zoomScale = 1;
let targetScale = 8;
let zoomCenterX = 0,
  zoomCenterY = 0;
let zoomStartTime = 0;
let zoomPhase = 0; // 0: idle, 1: zoom in, 2: hold, 3: zoom out

let normalModeStart = 0;
const ZOOM_DELAY = 5500;
let zoomTriggered = false;

function preload() {
  // Load images at original resolution (do NOT resize in preload)
  gs[5] = loadImage("gs/p0.png");
  gs[4] = loadImage("gs/p1.png");
  gs[3] = loadImage("gs/p3.png");
  gs[2] = loadImage("gs/p5.png");
  gs[1] = loadImage("gs/p6.png");
  gs[0] = loadImage("gs/p6.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);

  // Determine tile size
  if (width < height) {
    vScale = floor(width / 25);
  } else {
    vScale = floor(height / 25);
  }
  if (vScale < 4) vScale = 4;

  // Video capture at low resolution
  myvideo = createCapture(VIDEO);
  myvideo.size(floor(width / vScale), floor(height / vScale));
  myvideo.hide();

  // Do NOT resize images – keep original high-res versions
  // They will be drawn at vScale x vScale each frame.

  frameRate(30);
  normalModeStart = millis();
}

function draw() {
  background(250, 240, 230);

  let videoFrame = myvideo.get();
  videoFrame.loadPixels();

  // Trigger zoom after 45 seconds
  if (
    !zoomActive &&
    !zoomTriggered &&
    millis() - normalModeStart >= ZOOM_DELAY
  ) {
    startZoom(videoFrame);
  }

  // Update zoom animation
  if (zoomActive) {
    updateZoomAnimation();
  }

  // Apply transform and draw mosaic
  push();
  if (zoomActive && zoomScale > 1.001) {
    translate(width / 2, height / 2);
    scale(zoomScale);
    translate(-zoomCenterX, -zoomCenterY);
  }
  drawMosaic(videoFrame);
  pop();

  // Subtle vignette during hold
  if (zoomActive && zoomPhase === 2) {
    push();
    blendMode(MULTIPLY);
    fill(0, 0, 0, 60);
    rect(0, 0, width, height);
    pop();
  }
}

// Draw mosaic – each tile draws its image at vScale x vScale
function drawMosaic(videoFrame) {
  let w = videoFrame.width;
  let h = videoFrame.height;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let idx = (w - x - 1 + y * w) * 4;
      let r = videoFrame.pixels[idx];
      let g = videoFrame.pixels[idx + 1];
      let b = videoFrame.pixels[idx + 2];
      let bright = floor((r + g + b) / 3);
      let gsidx = floor(map(bright, 0, 255, 0, gs.length - 0.001));
      gsidx = constrain(gsidx, 0, gs.length - 1);
      let img = gs[gsidx];
      if (img) {
        // Draw image at tile size – original resolution preserved
        image(img, x * vScale, y * vScale, vScale, vScale);
      } else {
        fill(bright);
        noStroke();
        rect(x * vScale, y * vScale, vScale, vScale);
      }
    }
  }
}

function startZoom(videoFrame) {
  let cols = videoFrame.width;
  let rows = videoFrame.height;
  if (cols === 0 || rows === 0) return;

  // Define the region for random tile selection (fractions of grid size)
  // Use "middle fourth" = central 25% area (from 37.5% to 62.5%)
  let regionMin = 0.375; // 37.5% from left/top
  let regionMax = 0.625; // 62.5% from left/top

  // Alternative examples:
  // let regionMin = 0.25; let regionMax = 0.75;  // central 50%
  // let regionMin = 0.3;  let regionMax = 0.7;   // central 40% (original)
  // let regionMin = 0.0;  let regionMax = 1.0;   // full grid (anywhere)

  let minX = floor(cols * regionMin);
  let maxX = floor(cols * regionMax);
  let minY = floor(rows * regionMin);
  let maxY = floor(rows * regionMax);

  // Safety: ensure at least one column/row
  if (minX >= maxX) {
    minX = 0;
    maxX = cols - 1;
  }
  if (minY >= maxY) {
    minY = 0;
    maxY = rows - 1;
  }

  let targetCol = floor(random(minX, maxX + 1));
  let targetRow = floor(random(minY, maxY + 1));

  zoomCenterX = (targetCol + 0.5) * vScale;
  zoomCenterY = (targetRow + 0.5) * vScale;

  zoomActive = true;
  zoomPhase = 1;
  zoomStartTime = millis();
  zoomTriggered = true;
  zoomScale = 1;
}

function updateZoomAnimation() {
  let now = millis();
  let t = 0;
  let phaseDuration = 0;

  switch (zoomPhase) {
    case 1: // zoom in
      phaseDuration = 1000;
      t = min(1, (now - zoomStartTime) / phaseDuration);
      if (now - zoomStartTime >= phaseDuration) {
        zoomPhase = 2;
        zoomStartTime = now;
        t = 1;
      }
      zoomScale = lerp(1, targetScale, t);
      break;
    case 2: // hold
      zoomScale = targetScale;
      if (now - zoomStartTime >= 2000) {
        zoomPhase = 3;
        zoomStartTime = now;
      }
      break;
    case 3: // zoom out
      phaseDuration = 1000;
      t = min(1, (now - zoomStartTime) / phaseDuration);
      zoomScale = lerp(targetScale, 1, t);
      if (now - zoomStartTime >= phaseDuration) {
        zoomActive = false;
        zoomTriggered = false;
        normalModeStart = millis();
        zoomScale = 1;
      }
      break;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (width < height) {
    vScale = floor(width / 25);
  } else {
    vScale = floor(height / 25);
  }
  if (vScale < 4) vScale = 4;
  let newCols = floor(width / vScale);
  let newRows = floor(height / vScale);
  if (myvideo && newCols > 0 && newRows > 0) {
    myvideo.size(newCols, newRows);
  }
  // No need to resize images – they stay original
  if (zoomActive) {
    zoomActive = false;
    zoomTriggered = false;
    normalModeStart = millis();
  }
}

function keyPressed() {
  if (key === "s" || key === "S") {
    saveCanvas("brightness_mirror", "jpg");
  }
  if (key === "z" && !zoomActive && !zoomTriggered) {
    let videoFrame = myvideo.get();
    videoFrame.loadPixels();
    startZoom(videoFrame);
  }
  if (key === "r") {
    if (zoomActive) {
      zoomActive = false;
      zoomTriggered = false;
    }
    normalModeStart = millis();
    zoomTriggered = false;
    zoomScale = 1;
  }
}
