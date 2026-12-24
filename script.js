{
const $ = (s, el = document) => el.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
const wait = (ms) => new Promise((done) => setTimeout(done, still.matches ? 0 : ms));

// Runs step(0..1) over ms; jumps to the end when motion is reduced or the tab is hidden.
const tween = (ms, step) => new Promise((done) => {
  if (still.matches || document.hidden) { step(1); return done(); }
  const start = performance.now();
  const frame = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    step(ease(t));
    t < 1 ? requestAnimationFrame(frame) : done();
  };
  requestAnimationFrame(frame);
});

const button = (el, label, act) => {
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', label);
  el.addEventListener('click', act);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); }
  });
};

// ---- Crane: pick a container and it is lifted off the ship
const facts = {
  Terraform: 'Used at BMW Group, ExxonMobil, Accenture and Top Glove.',
  AWS: 'Migration and operations at BMW Group, backed by two AWS certifications.',
  Docker: 'Containers for a digital banking client at Accenture, run with Kubernetes.',
  'GitHub Actions': 'CI/CD at BMW Group and for a digital banking client at Accenture.',
  EKS: 'Kubernetes on AWS, alongside ECS Fargate and AKS on Azure.',
  Azure: 'Operations at BMW Group, distributed apps at Accenture, automation at Top Glove.',
  ArgoCD: 'GitOps delivery at BMW Group, paired with GitHub Actions.',
  Splunk: 'Part of my monitoring set, with CloudWatch, Azure Monitor and Grafana k6.',
  Python: 'One of my working languages, with Bash, Java and Go.',
  Wiz: 'Cloud security, alongside Microsoft Entra ID and AWS Directory Services.',
  CloudWatch: 'Monitoring on AWS, alongside Azure Monitor, Grafana k6 and Splunk.',
};
const UP = 98, boxes = $('.boxes'), trolley = $('#trolley'), cable = $('#cable'), hook = $('#hook'), bill = $('#bill');
let x = 644, y = UP, held = null, busy = false, next = null;

const draw = () => {
  trolley.setAttribute('transform', `translate(${x} 0)`);
  cable.setAttribute('d', `M-22 78V${y - 8}M22 78V${y - 8}`);
  hook.setAttribute('transform', `translate(0 ${y})`);
  if (held) held.el.setAttribute('transform', `translate(${x - 74} ${y})`);
};
const move = (toX, toY) => {
  const fx = x, fy = y;
  const ms = Math.min(900, 250 + 1.6 * (Math.abs(toX - fx) + Math.abs(toY - fy)));
  return tween(ms, (t) => { x = fx + (toX - fx) * t; y = fy + (toY - fy) * t; draw(); });
};
// Moving a node in the page drops keyboard focus, so put it back
const place = (el, before) => {
  const focused = document.activeElement === el;
  boxes.insertBefore(el, before);
  if (focused) el.focus({ preventScroll: true });
};
const show = (name) => {
  const b = document.createElement('b'), span = document.createElement('span'), hint = document.createElement('small');
  b.textContent = name;
  span.textContent = facts[name];
  const sky = $('#sun').getBoundingClientRect();
  hint.textContent = sky.left + sky.width / 2 < innerWidth
    ? 'Pick another container, or press the sun or moon.' : 'Pick another container.';
  bill.replaceChildren(b, span, hint);
};
const lift = async (box) => {
  if (busy) { next = box; return; }
  if (held === box) return;
  busy = true;
  show(box.name);
  if (held) {
    const old = held;
    await move(old.x, UP);
    await move(old.x, old.y);
    old.el.setAttribute('aria-pressed', 'false');
    held = null;
    place(old.el, old.mark);
    await move(old.x, UP);
  }
  await move(box.x, UP);
  await move(box.x, box.y);
  held = box;
  box.el.setAttribute('aria-pressed', 'true');
  place(box.el, null);
  await move(box.x, UP);
  busy = false;
  if (next) { const b = next; next = null; lift(b); }
};
const cargo = [...boxes.children].map((el) => {
  const [bx, by] = el.getAttribute('transform').match(/\d+/g).map(Number);
  const box = { el, name: $('text', el).textContent, x: bx + 74, y: by, mark: document.createComment('') };
  el.before(box.mark);
  return box;
});
for (const box of cargo) {
  button(box.el, `${box.name}: ${facts[box.name]}`, () => lift(box));
  box.el.setAttribute('aria-pressed', 'false');
}
draw();
lift(cargo.find((b) => b.name === 'CloudWatch'));

// ---- Sun and moon switch the page between day and night
const root = document.documentElement;
button($('#sun'), 'Switch between day and night', () => {
  const flip = () => {
    root.dataset.theme = getComputedStyle(root).getPropertyValue('--night').trim() === '1' ? 'light' : 'dark';
    try { localStorage.theme = root.dataset.theme; } catch {}
  };
  document.startViewTransition && !still.matches ? document.startViewTransition(flip) : flip();
});

// ---- Figures count up the first time they are seen
if (!still.matches) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      const full = target.textContent;
      tween(1100, (t) => {
        target.textContent = t === 1 ? full : full.replace(/\d+(\.\d+)?/g, (n, d) => (n * t).toFixed(d ? 1 : 0));
      });
    }
  }, { threshold: .6 });
  all('.figs dt').forEach((el) => seen.observe(el));
}

// ---- Pipeline simulation
const steps = all('.steps li'), log = $('#log'), run = $('#run');
$('#sim').hidden = false;
run.addEventListener('click', async () => {
  const stop = Number($('#case').value);
  run.disabled = true;
  steps.forEach((li) => { li.classList.remove('bad', 'now'); li.classList.add('wait'); });
  let failed = false;
  for (const [i, li] of steps.entries()) {
    const name = $('b', li).textContent;
    li.classList.replace('wait', 'now');
    log.textContent = `${name}…`;
    await wait(750);
    li.classList.remove('now');
    if (i === stop) {
      li.classList.add('bad');
      log.textContent = `Stopped at “${name}”. Nothing was deployed.`;
      failed = true;
      break;
    }
  }
  if (!failed) log.textContent = 'Released. v1.2.0 is running in dev.';
  run.disabled = false;
});

// ---- Filter the experience list by tool
const jobs = all('.jobs li'), chips = $('#filter [role=group]'), count = $('#filter [role=status]');
const uses = (li, tool) => li.dataset.tools.split(',').includes(tool);
$('#filter').hidden = false;
for (const tool of ['AWS', 'Azure', 'Terraform', 'GitHub Actions', 'ArgoCD', 'Docker', 'Java']) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.textContent = tool;
  chip.setAttribute('aria-pressed', 'false');
  chip.addEventListener('click', () => {
    const on = chip.getAttribute('aria-pressed') !== 'true';
    for (const c of chips.children) c.setAttribute('aria-pressed', String(on && c === chip));
    for (const li of jobs) li.classList.toggle('off', on && !uses(li, tool));
    const n = jobs.filter((li) => uses(li, tool)).length;
    count.textContent = on ? `${tool}: ${n} ${n === 1 ? 'role' : 'roles'}` : '';
  });
  chips.append(chip);
}

// ---- CV button: the page drops into the container while the file downloads
for (const link of all('.cv')) {
  link.addEventListener('click', () => {
    const label = $('b', link);
    link.classList.remove('go');
    void link.offsetWidth; // restart the animation on a second click
    link.classList.add('go');
    label.textContent = 'CV on its way';
    clearTimeout(link.timer);
    link.timer = setTimeout(() => { link.classList.remove('go'); label.textContent = 'Download my CV'; }, 4000);
  });
}

// ---- Power schedule
const grid = $('#grid'), from = $('#from'), to = $('#to'), weekend = $('#weekend');
grid.innerHTML = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, d) =>
  `<span>${day}</span>` + Array.from({ length: 24 }, (_, h) => `<i style="transition-delay:${h * 8 + d * 25}ms"></i>`).join('')).join('')
  + '<span></span>' + [0, 6, 12, 18].map((h) => `<small>${String(h).padStart(2, '0')}:00</small>`).join('');
const cells = [...grid.querySelectorAll('i')];
const clock = (h) => `${String(h).padStart(2, '0')}:00`;
const plan = (e) => {
  let a = Number(from.value), b = Number(to.value);
  if (a >= b) {
    if (e?.target === from) { b = a + 1; to.value = b; } else { a = b - 1; from.value = a; }
  }
  for (const [input, h] of [[from, a], [to, b]]) {
    $(`#${input.id}-out`).textContent = clock(h);
    input.setAttribute('aria-valuetext', clock(h));
  }
  cells.forEach((cell, i) => cell.classList.toggle('on', (i < 120 || weekend.checked) && i % 24 >= a && i % 24 < b));
  const hours = (b - a) * (weekend.checked ? 7 : 5);
  const big = document.createElement('b');
  big.textContent = `${Math.round(100 - hours / 1.68)}% fewer running hours`;
  $('#saved').replaceChildren(big, ` ${hours} of 168 hours a week`);
};
for (const input of [from, to, weekend]) input.addEventListener('input', plan);
$('#power').hidden = false;
plan();

// ---- Copy the email address
const copy = $('#copy');
if (navigator.clipboard) {
  copy.hidden = false;
  copy.setAttribute('aria-live', 'polite');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('.mail a').textContent);
      copy.textContent = 'Copied';
    } catch { copy.textContent = 'Could not copy'; }
    setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
  });
}
}
