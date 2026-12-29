(() => {
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* The headline arrives as scattered words and settles into order. */
  if (!calm.matches) {
    const scatter = [[-30, 70, -9], [40, -50, 7], [90, 60, 12], [-50, 40, -7], [70, -40, 9], [-30, 60, 8], [60, 40, -10], [30, 80, 6]];
    [...$('hero-h').children].forEach((word, i, words) => {
      const [x, y, turn] = scatter[i % scatter.length].map((n) => n * (1 - i * 0.06)); // later words have less far to go
      word.animate(
        [{ transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }],
        { duration: 850, delay: 340 * (1 - (1 - i / words.length) ** 1.6), easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'backwards' }
      );
    });
  }

  /* Menu: mark the section being read, and close after a choice on small screens */
  const menu = $('menu');
  const links = new Map([...menu.querySelectorAll('a')].map((link) => [document.querySelector(link.hash), link]));
  const reading = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) links.get(target).setAttribute('aria-current', 'true');
      else links.get(target).removeAttribute('aria-current');
    }
  }, { rootMargin: '-40% 0px -59% 0px' });
  for (const section of links.keys()) reading.observe(section);
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a') && CSS.supports('selector(:popover-open)') && menu.matches(':popover-open')) menu.hidePopover();
  });

  /* One-time entrances, for things that fill or draw when first seen */
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('seen');
      seen.unobserve(entry.target);
    }
  }, { threshold: 0.6 });
  document.querySelectorAll('.meter, .bands').forEach((el) => seen.observe(el));

  /* Skills linked to where they were used */
  const places = {
    internship: ['in my internship', '#experience'],
    spotify: ['in the Spotify pipeline', '#project-spotify'],
    taxi: ['in the NYC Taxi lakehouse', '#project-taxi'],
  };
  const placeBtns = [...document.querySelectorAll('[data-place]')];
  const skillBtns = [...document.querySelectorAll('.skills [data-in]')].map((li) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = li.textContent;
    button.setAttribute('aria-pressed', 'false');
    li.replaceChildren(button);
    return { button, used: li.dataset.in.split(' ') };
  });

  let settle;
  function pick(chosen, litSkills, litPlaces) {
    clearTimeout(settle);
    const clear = chosen.getAttribute('aria-pressed') === 'true';
    document.querySelector('.skills').classList.toggle('picking', !clear);
    let lit = 0;
    for (const { button } of skillBtns) {
      const on = !clear && litSkills.includes(button);
      button.style.transitionDelay = on ? `${Math.round(200 * Math.sqrt(lit++ / litSkills.length))}ms` : '';
      button.classList.toggle('lit', on);
      button.setAttribute('aria-pressed', String(!clear && button === chosen));
    }
    for (const button of placeBtns) {
      button.classList.toggle('lit', !clear && litPlaces.includes(button.dataset.place));
      button.setAttribute('aria-pressed', String(!clear && button === chosen));
    }
    /* The delays are only for lighting up; left on, they would slow every hover after. */
    settle = setTimeout(() => skillBtns.forEach(({ button }) => { button.style.transitionDelay = ''; }), 400);
    const out = $('used');
    out.replaceChildren();
    if (clear) return;
    out.append(chosen.dataset.place ? `${litSkills.length} skills used ` : `${chosen.textContent}: used `);
    litPlaces.forEach((place, i) => {
      if (i) out.append(i === litPlaces.length - 1 ? ' and ' : ', ');
      const link = document.createElement('a');
      [link.textContent, link.href] = places[place];
      out.append(link);
    });
    out.append('.');
  }
  for (const { button, used } of skillBtns) {
    button.addEventListener('click', () => pick(button, [button], used));
  }
  for (const button of placeBtns) {
    const place = button.dataset.place;
    button.addEventListener('click', () =>
      pick(button, skillBtns.filter((s) => s.used.includes(place)).map((s) => s.button), [place]));
  }

  /* About me: versions arrive one by one, and each new one closes the last */
  const list = $('versions');
  const versions = [...list.children];
  const until = (version) => version.querySelector('.until');
  let timer;
  function open(version) {
    for (const other of versions) {
      other.classList.toggle('open', other === version);
      other.querySelector('button').setAttribute('aria-expanded', String(other === version));
    }
  }
  function setUntil(version, text) {
    const label = until(version);
    if (label.textContent === text) return;
    label.textContent = text;
    label.classList.remove('flip');
    void label.offsetWidth;
    label.classList.add('flip');
  }
  function finish() {
    clearTimeout(timer);
    for (const version of versions) {
      version.classList.remove('waiting');
      setUntil(version, until(version).dataset.end);
    }
  }
  function arrive(i) {
    if (i) setUntil(versions[i - 1], until(versions[i - 1]).dataset.end);
    versions[i].classList.remove('waiting');
    open(versions[i]);
    timer = i < versions.length - 1 ? setTimeout(arrive, 1300, i + 1) : setTimeout(finish, 1100);
  }
  versions.forEach((version) => version.querySelector('button').addEventListener('click', () => {
    finish();
    open(version.classList.contains('open') ? null : version);
  }));
  open(versions.at(-1));
  if (!calm.matches) {
    for (const version of versions) {
      version.classList.add('waiting');
      until(version).textContent = 'now';
    }
    new IntersectionObserver((entries, observer) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      arrive(0);
    }, { rootMargin: '0px 0px -30% 0px' }).observe(list);
  }
  list.classList.add('live');

  /* Theme: dark unless the visitor chooses light */
  const root = document.documentElement;
  const isLight = () => root.dataset.theme === 'light';
  const labelTheme = () => {
    $('theme').textContent = isLight() ? 'Dark theme' : 'Light theme';
    document.querySelector('meta[name="theme-color"]').content = isLight() ? '#c6d6f3' : '#161333';
  };
  function switchTheme() {
    root.classList.add('switching');
    root.dataset.theme = isLight() ? 'dark' : 'light';
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('switching')));
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    labelTheme();
  }
  $('theme').addEventListener('click', () => {
    if (!document.startViewTransition || calm.matches) return switchTheme();
    /* The new theme spreads out from the button. */
    const box = $('theme').getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(switchTheme).ready.then(() => {
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 450, easing: 'cubic-bezier(.77, 0, .175, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }, () => {});
  });
  labelTheme();
})();
