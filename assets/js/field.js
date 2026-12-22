(() => {
  const root = document.documentElement;
  const language = document.querySelector("#language");
  const scenery = document.querySelector("#scenery");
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
    scenery.title = clear ? (zh ? "显示湖畔风景" : "Show lakeside scenery")
                          : (zh ? "切换为透明背景" : "Use a transparent background");
    menu.setAttribute("aria-label", zh ? "导航菜单" : "Menu");
    nav.setAttribute("aria-label", zh ? "页面导航" : "Sections");
  }
  language.addEventListener("click", () => {
    root.lang = root.lang === "en" ? "zh-CN" : "en";
    remember("lang", root.lang);
    updateControls();
  });
  scenery.addEventListener("click", () => {
    root.dataset.scene = root.dataset.scene === "lake" ? "clear" : "lake";
    remember("scene", root.dataset.scene);
    updateControls();
  });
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
})();
