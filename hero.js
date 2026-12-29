/* The hero: tangled lines of raw changes sort themselves into five clean bands,
   one per table. Small bright marks are records moving through. WebGL draws them;
   without it, the 2D canvas shows one still frame. */
(() => {
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('streams');
  const text = document.querySelector('.hero-text');
  const button = document.getElementById('motion');
  const gl = canvas.getContext('webgl2', { antialias: false });
  const pen = gl ? null : canvas.getContext('2d');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isStill = () => !gl || reduced.matches;
  const BANDS = 5;
  const DARK = ['#ffd58a', '#fab268', '#ef7f55', '#d64a52', '#a8508c'];
  const LIGHT = ['#6b1d40', '#a82c46', '#d6573c', '#e58a2e', '#4a63b8'];
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* A fixed seed, so the tangle is the same on every visit. */
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  let w = 0, h = 0, lines = [], step = 14, width = 2, top = 0;
  let time = 6, drawn = 0, last = 0, running = false, onScreen = true, paused = false, push = 0, goal = 0, flow = 1;
  const pointer = { x: 0, y: 0 }; // trails behind the real one, which is `mouse`
  const mouse = { x: 0, y: 0 };

  /* Each line is one instance of a thin strip, bent into place by the vertex shader. */
  const POINTS = 160;
  let upload, paint;
  if (gl) {
    const vertex = `#version 300 es
      in vec2 strip;              // position along the line, and which edge
      in vec4 a, b;               // from, lane, p, q  /  f, shift, at, speed
      in float band;
      uniform vec4 box;           // width, height, top of the tangle, line width
      uniform vec4 now;           // time, drawn, push, 1 when drawing records
      uniform vec2 pointer, turn; // turn: where sorting starts and ends
      uniform vec3 colours[5];
      out vec3 colour;
      out float edge, half_;
      float curve(float x) {
        float u = x / box.x;
        float wave = sin(u * 9. * b.x + a.z + now.x * .22) * .3 + sin(u * 17. * b.x + a.w - now.x * .16) * .13;
        float tangle = box.z + (box.y - box.z - 14.) * clamp(.5 + (a.x - .5) * .55 + wave * .62, 0., 1.);
        float at = mix(tangle, a.y, smoothstep(turn.x + b.y, turn.y + b.y, u));
        vec2 d = vec2(x, at) - pointer;
        return at + d.y * now.z * 1.1 * exp(-d.x * d.x / 9000. - d.y * d.y / 5200.);
      }
      void main() {
        float reach = box.x * now.y;
        float x = strip.x * min(box.x + 2., reach * (.85 + b.z * .3));
        if (now.w > .5) {
          x = fract((b.z + now.x * b.w) / 1.05) * 1.05 * box.x;
          x = (x > reach * .85 ? -100. : x) + strip.x * 14.;
        }
        float y = curve(x);
        vec2 along = normalize(vec2(2., curve(x + 1.) - curve(x - 1.)));
        half_ = box.w * .5;
        edge = strip.y * (half_ + 1.);
        vec2 p = vec2(x, y) + vec2(-along.y, along.x) * edge;
        colour = now.w > .5 ? vec3(1.) : colours[int(band)];
        gl_Position = vec4(p.x / box.x * 2. - 1., 1. - p.y / box.y * 2., 0., 1.);
      }`;
    const fragment = `#version 300 es
      precision highp float;
      in vec3 colour;
      in float edge, half_;
      out vec4 result;
      void main() {
        float a = clamp(half_ + .5 - abs(edge), 0., 1.);
        result = vec4(colour * a, a);
      }`;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = (name) => gl.getUniformLocation(program, name);
    const at = { box: u('box'), now: u('now'), pointer: u('pointer'), turn: u('turn'), colours: u('colours') };
    const strip = [];
    for (let i = 0; i < POINTS; i++) strip.push(i / (POINTS - 1), -1, i / (POINTS - 1), 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
    const attribute = (name, size, stride, offset, divisor) => {
      const slot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(slot, divisor);
    };
    attribute('strip', 2, 0, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    attribute('a', 4, 36, 0, 1);
    attribute('b', 4, 36, 16, 1);
    attribute('band', 1, 36, 32, 1);

    upload = (all) => {
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all.flatMap((l) => [l.from, l.lane, l.p, l.q, l.f, l.shift, l.at, l.speed, l.b])), gl.STATIC_DRAW);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4f(at.box, w, h, top, width);
      gl.uniform2f(at.turn, all[0].start, all[0].end);
    };
    paint = (colours) => {
      gl.uniform3fv(at.colours, colours.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)));
      gl.uniform2f(at.pointer, pointer.x, pointer.y);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const records of [0, 1]) {
        gl.uniform4f(at.now, time, drawn, push, records);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, POINTS * 2, lines.length);
      }
    };
  }

  function measure() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 2);
    w = box.width;
    h = box.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (pen) pen.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* Beside the text the bands use the full height; the tangle stays below it. */
    const beside = getComputedStyle(canvas).position === 'absolute';
    top = beside ? text.getBoundingClientRect().bottom - box.top + 28 : 14;
    const bandTop = beside ? h * 0.07 : 14;
    const bandArea = h - bandTop - (beside ? h * 0.07 : 14);
    const gap = bandArea * 0.045;
    const bandHeight = (bandArea - gap * (BANDS - 1)) / BANDS;
    const each = Math.max(9, Math.min(24, Math.round(bandHeight / 5)));
    const pitch = bandHeight / each;
    width = pitch * 0.62;
    step = w < 700 ? 8 : 14;
    seed = 7;
    lines = [];
    for (let i = 0; i < each; i++) {
      for (let b = 0; b < BANDS; b++) {
        lines.push({
          b,
          from: random(),
          lane: bandTop + b * (bandHeight + gap) + (i + 0.5) * pitch,
          p: random() * 6.28, q: random() * 6.28, f: 0.7 + random() * 1.1,
          shift: (random() - 0.5) * 0.09, at: random(), speed: 0.05 + random() * 0.05,
          start: beside ? 0.4 : 0.22, end: beside ? 0.8 : 0.74,
        });
      }
    }
    if (gl) upload(lines);
    draw();
  }

  /* The same curve is written twice: here for the still frame, and in the shader. */
  function y(line, x) {
    const u = x / w;
    const room = h - top - 14;
    const wave = Math.sin(u * 9 * line.f + line.p + time * 0.22) * 0.3 + Math.sin(u * 17 * line.f + line.q - time * 0.16) * 0.13;
    const tangle = top + room * Math.max(0, Math.min(1, 0.5 + (line.from - 0.5) * 0.55 + wave * 0.62));
    const s = smooth(line.start + line.shift, line.end + line.shift, u);
    return tangle + (line.lane - tangle) * s;
  }

  function draw() {
    const colours = root.dataset.theme === 'light' ? LIGHT : DARK;
    if (gl) return paint(colours);
    const reach = w * drawn;
    pen.clearRect(0, 0, w, h);
    pen.lineWidth = width;
    for (const line of lines) {
      const end = Math.min(w, reach * (0.85 + line.at * 0.3));
      if (end <= 0) continue;
      pen.beginPath();
      pen.moveTo(0, y(line, 0));
      for (let x = step; x < end; x += step) pen.lineTo(x, y(line, x));
      pen.lineTo(end + 1, y(line, end + 1));
      pen.strokeStyle = colours[line.b];
      pen.stroke();
    }
  }

  function frame(now) {
    const passed = (now - last) / 1000;
    const dt = Math.min(0.05, passed);
    last = now;
    flow += ((paused ? 0 : 1) - flow) * (1 - Math.exp(-dt * 7)); // pausing slows to a stop
    time += dt * flow;
    drawn = Math.min(1.2, drawn + Math.min(0.25, passed) * 0.8); /* finishes on time on slow devices too */
    push += ((paused ? 0 : goal) - push) * (1 - Math.exp(-dt * 6));
    const follow = 1 - Math.exp(-dt * 9);
    pointer.x += (mouse.x - pointer.x) * follow;
    pointer.y += (mouse.y - pointer.y) * follow;
    draw();
    const stopped = paused && flow < 0.01 && push < 0.01 && drawn >= 1.2;
    running = onScreen && !stopped && !isStill();
    if (running) requestAnimationFrame(frame);
  }
  function wake() {
    if (running || !onScreen || isStill()) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function still() {
    button.hidden = isStill();
    if (isStill()) { drawn = 1.2; draw(); }
  }

  if (isStill()) drawn = 1.2;
  measure();
  still();
  wake();
  new ResizeObserver(measure).observe(canvas);
  new ResizeObserver(measure).observe(text);
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; wake(); }).observe(canvas);
  new MutationObserver(draw).observe(root, { attributeFilter: ['data-theme'] });
  reduced.addEventListener('change', () => { paused = false; still(); wake(); });
  button.addEventListener('click', () => {
    paused = !paused;
    button.textContent = paused ? 'Play motion' : 'Pause motion';
    wake();
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    hero.addEventListener('pointermove', (e) => {
      const box = canvas.getBoundingClientRect();
      mouse.x = e.clientX - box.left;
      mouse.y = e.clientY - box.top;
      if (push < 0.02) Object.assign(pointer, mouse); // start where the pointer enters
      goal = 1;
    });
    hero.addEventListener('pointerleave', () => { goal = 0; });
  }
})();
