/* Project scenes. The same tiles rearrange at every step, so the data can be
   followed from raw files to the finished model. Layouts use a 600 x 430 grid. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const TILE = 14;
  const grid = (k, cols, x, y, pitch) => ({
    x: x + (k % cols) * pitch,
    y: y + Math.floor(k / cols) * pitch,
    s: (pitch * 0.82) / TILE,
  });

  /* Spotify: one fact table and four dimensions */
  const tables = [16, 6, 6, 6, 6].flatMap((n, table) =>
    Array.from({ length: n }, (_, k) => ({ table, k }))
  );
  const star = [[244, 160], [50, 100], [466, 100], [50, 312], [466, 312]];
  const starTile = ({ table, k }) => grid(k, table ? 3 : 4, ...star[table], 28);

  const spotify = {
    tiles: tables.map((t, i) => ({ ...t, order: (i * 17) % 40, tone: t.table, closed: t.table === 1 && t.k === 4 })),
    steps: [
      ({ order: o }) =>
        o < 24 ? grid(o, 4, 44, 96, 38)
        : o < 34 ? grid(o - 24, 2, 280, 134, 38)
        : grid(o - 34, 2, 440, 210, 38),
      (t) => grid(t.k, 16, 208, 88 + t.table * 66, 23),
      starTile,
      (t) => {
        const p = starTile(t);
        return { x: 341 + (p.x - 50) * 0.46, y: 165 + (p.y - 100) * 0.46, s: p.s * 0.46 };
      },
    ],
  };

  /* NYC Taxi: 48 trips */
  const boroughs = [22, 11, 8, 4, 3].flatMap((n, row) =>
    Array.from({ length: n }, (_, k) => ({ row, k }))
  );
  const taxi = {
    tiles: boroughs.map((t, i) => ({ ...t, order: (i * 19) % 48, tone: 'taxi' })),
    steps: [
      ({ order: o }) => {
        const month = Math.floor(o / 4);
        return grid(o % 4, 2, 40 + (month % 4) * 140, 92 + Math.floor(month / 4) * 108, 28);
      },
      ({ order: o }) => grid(o, 8, 124, 112, 44),
      ({ order: o }) => {
        const version = Math.floor(o / 16);
        return grid(o % 16, 8, 40 + version * 95, 318 - version * 108, 28);
      },
      (t) => grid(t.k, 22, 200, 92 + t.row * 64, 17),
    ],
  };

  /* Internship: 24 changes. A step can have beats, which play one after another. */
  const lane = (k) => k % 3;
  const at = (k) => Math.floor(k / 3);
  const toHistory = (beat) => ({ k }) => {
    const row = Math.min(lane(k), beat);
    return { ...grid(at(k), 8, 150, 98 + row * 72, 34), closed: row < beat };
  };
  const onNodes = ({ k }) => grid(at(k), 4, 46 + lane(k) * 192, 124, 32);
  const internship = {
    tiles: Array.from({ length: 24 }, (_, k) => ({ k, tone: [1, 0, 2][lane(k)] })),
    steps: [
      [
        ({ k }) => (k < 16 ? grid(k, 4, 28, 106, 27) : grid(k - 16, 4, 28, 252, 27)),
        ({ k }) => grid(at(k), 8, 232, 136 + lane(k) * 60, 23),
        ({ k }) => grid(k, 4, 468, 106, 27),
      ],
      [toHistory(0), toHistory(1), toHistory(2)],
      [
        onNodes,
        (t) => (lane(t.k) === 1 ? grid(8 + (at(t.k) % 4), 4, at(t.k) < 4 ? 46 : 430, 124, 32) : onNodes(t)),
        onNodes,
      ],
    ],
  };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 860px)');

  for (const [name, scene] of Object.entries({ internship, spotify, taxi })) {
    const project = document.getElementById(name === 'internship' ? 'experience' : `project-${name}`);
    const svg = project.querySelector('svg');
    const steps = [...project.querySelectorAll('.steps li, .work > div')];
    const layer = svg.querySelector('.tiles');

    const rects = scene.tiles.map((tile, i) => {
      const rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('width', TILE);
      rect.setAttribute('height', TILE);
      rect.setAttribute('rx', 2);
      rect.setAttribute('class', `tone-${tile.tone}${tile.closed ? ' closed' : ''}`);
      layer.append(rect);
      return rect;
    });

    let timer, shown = -1;
    const places = [];
    function play(beats, beat, more) {
      svg.dataset.beat = beat + 1;
      rects.forEach((rect, i) => {
        const p = beats[beat](scene.tiles[i]);
        /* Tiles bound for the left set off first and the gaps shrink, so the move
           reads as one wave. Tiles with further to go take longer. */
        const from = places[i] ?? p;
        const far = Math.hypot(p.x - from.x, p.y - from.y);
        rect.style.transitionDuration = `${Math.round(Math.min(800, 420 + far * 1.1))}ms, 300ms`;
        rect.style.transitionDelay = `${Math.round(180 * Math.sqrt(Math.min(1, (p.x + p.y * 0.4) / 760)))}ms`;
        places[i] = p;
        rect.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.s})`;
        if (p.closed !== undefined || beats.length > 1) rect.classList.toggle('past', Boolean(p.closed));
      });
      if (more && beat < beats.length - 1) timer = setTimeout(play, 1500, beats, beat + 1, true);
    }
    function show(index, more = true) {
      if (more && index === shown) return; // scrolled away and back: nothing to replay
      if (more) shown = index;
      clearTimeout(timer);
      const beats = [scene.steps[index]].flat();
      svg.dataset.step = index + 1;
      steps.forEach((el, i) => el.classList.toggle('on', i === index));
      play(beats, reduced.matches ? beats.length - 1 : 0, more);
    }

    /* The active step is the one crossing a thin line in the viewport. */
    let observer;
    function watch() {
      observer?.disconnect();
      observer = new IntersectionObserver(
        (entries) => {
          const hit = entries.find((entry) => entry.isIntersecting);
          if (hit) show(steps.indexOf(hit.target));
        },
        { rootMargin: narrow.matches ? '-70% 0px -29% 0px' : name === 'internship' ? '-36% 0px -63% 0px' : '-50% 0px -49% 0px' }
      );
      steps.forEach((el) => observer.observe(el));
    }
    show(0, false);
    watch();
    narrow.addEventListener('change', watch);
  }
})();
