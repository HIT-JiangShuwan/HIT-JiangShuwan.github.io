(() => {
  const root = document.documentElement;
  const language = document.querySelector("#language");
  const scenery = document.querySelector("#scenery");
  const motion = document.querySelector("#motion");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reduceMotion.matches;
  try { paused ||= localStorage.getItem("xin.skyPaused") === "true"; } catch {}
  const refreshSky = makeSky(document.querySelector("#sky"));
  const menu = document.querySelector("#menu");
  const nav = document.querySelector("#sections");
  const links = [...nav.querySelectorAll("a")];
  const sections = links.map(link => document.querySelector(link.hash));
  const pageTitle = document.title;

  function remember(key, value) {
    try { localStorage.setItem("xin." + key, value); } catch {}
  }
  function updateControls() {
    const zh = root.lang === "zh-CN";
    const clear = root.dataset.scene === "clear";
    document.title = zh ? "尹鑫（Shawn）| 哈尔滨工业大学" : pageTitle;
    language.title = zh ? "Switch to English" : "切换至中文";
    language.setAttribute("aria-label", language.title);
    scenery.setAttribute("aria-label", zh ? "透明背景" : "Transparent background");
    scenery.setAttribute("aria-pressed", String(clear));
    scenery.title = clear ? (zh ? "显示夜空" : "Show night sky")
                          : (zh ? "切换为透明背景" : "Use a transparent background");
    motion.setAttribute("aria-pressed", String(paused));
    motion.setAttribute("aria-label", zh ? "暂停星空动效" : "Pause sky animation");
    motion.title = paused ? (zh ? "播放星空动效" : "Play sky animation")
                          : (zh ? "暂停星空动效" : "Pause sky animation");
    document.querySelector('meta[name="theme-color"]').content = clear ? "#f8fcff" : "#061328";
    menu.setAttribute("aria-label", zh ? "导航菜单" : "Menu");
    nav.setAttribute("aria-label", zh ? "页面导航" : "Sections");
  }
  language.addEventListener("click", () => {
    root.lang = root.lang === "en" ? "zh-CN" : "en";
    remember("lang", root.lang);
    updateControls();
  });
  scenery.addEventListener("click", () => {
    root.dataset.scene = root.dataset.scene === "sky" ? "clear" : "sky";
    remember("scene", root.dataset.scene);
    refreshSky();
    updateControls();
  });
  motion.addEventListener("click", () => {
    paused = !paused;
    remember("skyPaused", String(paused));
    refreshSky();
    updateControls();
  });
  reduceMotion.addEventListener("change", event => {
    if (event.matches) {
      paused = true;
      refreshSky();
      updateControls();
    }
  });
  refreshSky();
  updateControls();

  function displayMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
  }
  menu.addEventListener("click", () => {
    const open = !nav.classList.contains("open");
    displayMenu(open);
    if (open) nav.querySelector("[aria-current]").focus({preventScroll: true});
  });
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) displayMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      displayMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("focusin", event => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) displayMenu(false);
  });
  matchMedia("(max-width: 790px)").addEventListener("change", () => displayMenu(false));

  // The two columns share a vertical position. Honor the selected link when
  // more than one section is visible or scrolling ends before the anchor.
  function indicate(index) {
    links.forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
  function syncNavigation() {
    const target = links.findIndex(link => link.hash === location.hash);
    const positions = sections.map(section => section.getBoundingClientRect());
    const end = scrollY + innerHeight >= root.scrollHeight - 2;
    const line = Math.min(innerHeight * .43, 300);
    if (scrollY < 2 && (!end || target < 0)) return indicate(0);
    if (target >= 0 && positions[target].top < (end ? innerHeight : line) &&
        positions[target].bottom > (end ? 80 : line)) return indicate(target);
    if (end) return indicate(sections.length - 1);
    let active = 0;
    positions.forEach((box, i) => {
      if (box.top <= line && box.top > positions[active].top) active = i;
    });
    indicate(active);
  }
  window.addEventListener("hashchange", syncNavigation);
  window.addEventListener("scroll", syncNavigation, {passive: true});
  window.addEventListener("resize", syncNavigation);
  window.addEventListener("load", syncNavigation);
  syncNavigation();

  // A viewport-sized alpha layer. All scenery is procedural and independent of the profile.
  function makeSky(canvas) {
    const ctx = canvas.getContext("2d", {alpha: true});
    if (!ctx) {
      motion.hidden = true;
      return () => {};
    }
    const tau = Math.PI * 2;
    const stars = [];
    let width, height, scale, originX, originY, frame;
    let time = 0, last = 0;
    let seed = 384;
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function resize() {
      const w = Math.max(canvas.clientWidth, 1);
      const h = Math.max(canvas.clientHeight, 1);
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(3500000 / (w * h)));
      if (w === width && h === height && Math.round(w * ratio) === canvas.width) return;
      width = w;
      height = h;
      scale = Math.min(width / 950, 1.22);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      originX = width * .61;
      originY = -height * .48;
      seed = 384;
      stars.length = 0;
      const reach = Math.hypot(originX, height - originY);
      const count = Math.max(155, Math.min(680, Math.round(width * height / 2700)));
      for (let i = 0; i < count; i++) {
        stars.push({
          radius: Math.sqrt(random()) * reach,
          angle: random() * tau,
          phase: random() * tau,
          size: .42 + Math.pow(random(), 5) * 1.65,
          speed: .4 + random() * 1.4,
          tone: i % 7 === 0 ? 0 : i % 3 === 0 ? 1 : 2
        });
      }
      draw();
    }

    function glow(x, y, radius, color, brightness) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, color);
      light.addColorStop(1, color + "00");
      ctx.globalAlpha = brightness;
      ctx.fillStyle = light;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    function spark(x, y, size, color, alpha) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, size * .65, 0, tau);
      ctx.fill();
      if (size < 1.38) return;
      glow(x, y, size * 6, color, alpha * .38);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(x, y - 3.5 * size);
      ctx.lineTo(x + .48 * size, y - .36 * size);
      ctx.lineTo(x + 2.5 * size, y);
      ctx.lineTo(x + .48 * size, y + .36 * size);
      ctx.lineTo(x, y + 3.5 * size);
      ctx.lineTo(x - .48 * size, y + .36 * size);
      ctx.lineTo(x - 2.5 * size, y);
      ctx.lineTo(x - .48 * size, y - .36 * size);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function meteor(x0, y0, duration, period, offset, tone, size) {
      const phase = (time + offset) % period;
      if (phase >= duration) return;
      const t = phase / duration;
      const x = x0 * width - t * Math.min(550, width * .7);
      const y = y0 * height + t * Math.min(265, width * .36);
      const intensity = Math.sin(t * Math.PI);
      const length = (44 + scale * 135) * size * Math.min(1, t * 6);
      const x2 = x + length, y2 = y - length * .48;
      const tail = ctx.createLinearGradient(x, y, x2, y2);
      tail.addColorStop(0, tone);
      tail.addColorStop(.23, tone + "aa");
      tail.addColorStop(1, tone + "00");
      ctx.strokeStyle = tail;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.globalAlpha = intensity * .15;
      ctx.lineWidth = 5 * size;
      ctx.stroke();
      ctx.globalAlpha = intensity;
      ctx.lineWidth = size * 1.4;
      ctx.stroke();
      spark(x, y, size * 1.95, tone, intensity);
    }

    function draw() {
      const clear = root.dataset.scene === "clear";
      const colors = clear ? ["#bd8015", "#3687af", "#466f97"] : ["#ffda81", "#8fefff", "#eaf6ff"];
      ctx.clearRect(0, 0, width, height);

      // A slow band of high mist changes the light along the horizon.
      if (!clear) {
        ctx.save();
        ctx.scale(1, .54);
        for (let i = 0; i < 4; i++) {
          const a = time * .14 + i * 1.8;
          const x = (.15 + i * .28 + .1 * Math.sin(a)) * width;
          const y = (.85 - .08 * i + .045 * Math.cos(a * 1.7)) * height;
          glow(x, y / .54, Math.min(490, width * .5), "#36c8e3", .08 + .035 * Math.sin(a));
        }
        ctx.restore();
      }

      for (const s of stars) {
        const angle = s.angle + time * .006;
        const x = originX + s.radius * Math.cos(angle);
        const y = originY + s.radius * Math.sin(angle);
        if (x < -10 || y < -10 || x > width + 10 || y > height + 10) continue;
        const color = colors[s.tone];
        const flicker = .59 + .38 * Math.sin(s.phase + s.speed * time);
        const alpha = flicker * (clear ? .51 : .95);
        if (s.size > 1.65) {
          ctx.beginPath();
          ctx.arc(originX, originY, s.radius, angle - .058, angle);
          ctx.globalAlpha = alpha * .38;
          ctx.strokeStyle = color;
          ctx.lineWidth = .7;
          ctx.stroke();
        }
        spark(x, y, s.size, color, alpha);
      }
      meteor(.99,.038, 1.92, 5.7, .89, colors[0], 1.15);
      meteor(.58,.058, 1.54, 6.8, 4.4, colors[1], .78);
      meteor(1.09,.40, 2.04, 7.6, 4.7, colors[2], .82);
      meteor(.30,.35, 1.74, 9.4, 3.2, colors[0], .76);
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (!last) last = now;
      const delta = now - last;
      if (delta < 32) return;
      last = now;
      time += Math.min(delta, 100) / 1000;
      draw();
    }
    function refresh() {
      cancelAnimationFrame(frame);
      last = 0;
      draw();
      if (!paused && !document.hidden) frame = requestAnimationFrame(tick);
    }
    window.addEventListener("resize", resize, {passive: true});
    document.addEventListener("visibilitychange", refresh);
    resize();
    return refresh;
  }
})();
