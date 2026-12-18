(function () {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hexToRgb(hex) {
    if (!hex) return { r: 21, g: 154, b: 130 };
    const value = hex.trim();
    if (value.startsWith("#")) {
      const raw = value.slice(1);
      const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
      const num = parseInt(full, 16);
      if (!Number.isNaN(num)) {
        return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
      }
    }
    const rgba = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgba) return { r: +rgba[1], g: +rgba[2], b: +rgba[3] };
    return { r: 21, g: 154, b: 130 };
  }

  function getThemeColor(name) {
    return getComputedStyle(root).getPropertyValue(name).trim();
  }

  function addCanvas() {
    if (reduceMotion) return;
    const canvas = document.getElementById("jude-vfx-network");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let particles = [];
    let raf = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 720 ? 34 : width < 1100 ? 52 : 72;
      particles = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.18,
        r: i % 9 === 0 ? 1.8 : 1.15 + Math.random() * 0.9,
        gold: i % 11 === 0
      }));
    }

    function draw() {
      const green = hexToRgb(getThemeColor("--green"));
      const gold = hexToRgb(getThemeColor("--gold"));
      const isLight = root.getAttribute("data-theme") === "light";
      const pointAlpha = isLight ? 0.13 : 0.24;
      const lineAlpha = isLight ? 0.045 : 0.075;
      const maxDistance = width < 720 ? 96 : 132;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDistance) {
            const alpha = (1 - dist / maxDistance) * lineAlpha;
            ctx.strokeStyle = `rgba(${green.r}, ${green.g}, ${green.b}, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        const color = p.gold ? gold : green;
        ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${p.gold ? pointAlpha * 0.82 : pointAlpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("beforeunload", function () {
      if (raf) cancelAnimationFrame(raf);
    });
  }

  function addRevealEffects() {
    root.classList.add("vfx-ready");
    document.body.classList.add("home-vfx");

    const selectors = [
      ".hero",
      ".trust-strip",
      ".section",
      ".placeholder-footer",
      "footer"
    ];
    const items = Array.from(document.querySelectorAll(selectors.join(","))).filter(Boolean);
    items.forEach((el, index) => {
      el.classList.add("vfx-reveal");
      if (index % 3 === 1) el.classList.add("vfx-delay-1");
      if (index % 3 === 2) el.classList.add("vfx-delay-2");
    });

    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("vfx-visible"));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("vfx-visible");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.13, rootMargin: "0px 0px -8% 0px" });

    items.forEach((el) => observer.observe(el));
  }

  function addHeroOrbs() {
    if (reduceMotion) return;
    const panel = document.querySelector(".hero .visual-panel");
    if (!panel || panel.querySelector(".vfx-orb")) return;
    ["o1", "o2 gold", "o3 gold", "o4", "o5"].forEach((cls) => {
      const orb = document.createElement("span");
      orb.className = "vfx-orb " + cls;
      orb.setAttribute("aria-hidden", "true");
      panel.appendChild(orb);
    });
  }

  function parseNumber(text) {
    const match = text.trim().match(/^(\d[\d,]*)(.*)$/);
    if (!match) return null;
    const value = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(value)) return null;
    return { value, suffix: match[2] || "" };
  }

  function animateMetric(el) {
    if (el.dataset.vfxCounted === "1") return;
    const finalText = el.textContent.trim().replace(/\s+/g, " ");
    const parsed = parseNumber(finalText);
    if (!parsed) return;
    const finalHtml = el.innerHTML;
    const liveRevision = el.dataset.liveRevision || "";
    const unitMatch = finalText.match(/\b(JUDE)\b/);
    const unit = unitMatch ? unitMatch[1] : "";
    const suffix = unit ? "" : parsed.suffix;
    const duration = parsed.value > 100000 ? 1300 : 900;
    const start = performance.now();
    el.dataset.vfxCounted = "1";
    el.classList.add("vfx-counting");

    function frame(now) {
      if ((el.dataset.liveRevision || "") !== liveRevision) {
        el.classList.remove("vfx-counting");
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(parsed.value * eased);
      if (unit) {
        el.innerHTML = `${current.toLocaleString("en-US")} <span class="metric-unit">${unit}</span>`;
      } else {
        el.textContent = current.toLocaleString("en-US") + suffix;
      }
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        el.innerHTML = finalHtml;
        el.classList.remove("vfx-counting");
      }
    }

    requestAnimationFrame(frame);
  }

  function addMetricCounters() {
    if (reduceMotion) return;
    const panel = document.querySelector(".status-panel");
    if (!panel) return;
    const values = Array.from(panel.querySelectorAll(".metric-card strong"));
    let visible = !("IntersectionObserver" in window);
    let statsReady = ["cache", "api", "explorer"].includes(panel.getAttribute("data-live-source"));

    function maybeAnimate() {
      if (!visible || !statsReady) return;
      values.forEach(animateMetric);
    }

    document.addEventListener("judecoin:live-stats-ready", function () {
      statsReady = true;
      maybeAnimate();
    });

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          visible = true;
          maybeAnimate();
          observer.disconnect();
        }
      }, { threshold: 0.28 });
      observer.observe(panel);
    } else {
      maybeAnimate();
    }
  }

  function init() {
    addRevealEffects();
    addHeroOrbs();

    addCanvas();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

(function () {
  "use strict";
  const film = document.querySelector(".hero .film");
  if (!film) return;
  const video = film.querySelector("video");
  if (video) video.addEventListener("contextmenu", event => event.preventDefault());
  const hero = film.closest(".hero"), copy = hero.firstElementChild;
  const surface = document.createElement("canvas");
  surface.className = "pulse-field";
  surface.setAttribute("aria-hidden","true");
  const ctx = surface.getContext("2d");
  if (!ctx) return;
  film.prepend(surface);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = Math.PI * 2;
  let w,h,l,r,t,b,dpr,small,visible=true,anim=0,resize=0,prev=0;
  let jade,brass,span;
  function background(){
    const dark=document.documentElement.dataset.theme==="dark";
    jade=dark?"#51e8bf":"#007f70";
    brass=dark?"#f6cd7a":"#ba8029";
    span=Math.min(l,r,w*.38);
  }
  function draw(seconds){
    if(!w||!h)return;
    ctx.clearRect(0,0,w+l+r+1,h+t+b+1);
    if(span<8)return;
    const phase=seconds*tau/6.6;
    const unit=Math.min(1,span/70);
    const reach=Math.min(h*.415,span*2.15+62);
    const rise=0.62*Math.sin(phase);
    const width=.54+.04*Math.cos(phase);
    const px=u=>span*(width-.61*u*u);
    const py=u=>reach*u;
    function thread(color,thickness,opacity,limit,offset){
      const grad=ctx.createLinearGradient(0,-reach*limit,0,reach*limit);
      grad.addColorStop(0,color+"00");grad.addColorStop(.24,color+"ae");
      grad.addColorStop(.5,color);grad.addColorStop(.76,color+"ae");grad.addColorStop(1,color+"00");
      ctx.globalAlpha=opacity;ctx.strokeStyle=grad;ctx.lineWidth=thickness;
      ctx.beginPath();ctx.moveTo(px(-limit)+offset,py(-limit));
      ctx.quadraticCurveTo(2*px(0)-px(limit)+offset,0,px(limit)+offset,py(limit));ctx.stroke();
    }
    function dot(x,y,r,c,alpha){
      ctx.globalAlpha=alpha;ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
    }
    ctx.save();
    ctx.translate((surface.width/dpr)*.5,t+h*.5);
    for(const sign of [-1,1]){
      ctx.save();ctx.scale(sign,1);ctx.translate(w*.5,0);
      thread(jade,1.12,.77,1,0);
      if(span>42)thread(brass,.95,.8,.59,.158*span);
      const x=px(rise),y=py(rise),k=.76+.24*unit;
      const halo=ctx.createRadialGradient(x,y,0,x,y,20*k);
      halo.addColorStop(0,jade+"63");halo.addColorStop(1,jade+"00");
      dot(x,y,20*k,halo,1);
      ctx.strokeStyle=jade;ctx.lineWidth=.85;ctx.globalAlpha=.56;
      ctx.beginPath();ctx.arc(x,y,7.5*k,0,tau);ctx.stroke();
      dot(x,y,4.3*k,jade,1);dot(x,y,1.8*k,"#fffce8",1);
      if(span>42)dot(px(-rise*.57)+.158*span,py(-rise*.57),2.55,brass,1);
      ctx.restore();
    }
    const edge=Math.min(t,b)*.38;
    if(edge>=6)for(const v of [-1,1]){
      const Y=v*(h/2+edge);
      const glow=ctx.createLinearGradient(-w*.31,0,w*.31,0);
      glow.addColorStop(0,brass+"00");glow.addColorStop(.5,brass);glow.addColorStop(1,brass+"00");
      ctx.strokeStyle=glow;ctx.lineWidth=1;ctx.globalAlpha=.8;ctx.beginPath();
      ctx.moveTo(-w*.31,Y-v*edge*.34);ctx.quadraticCurveTo(0,Y+v*edge*.34,w*.31,Y-v*edge*.34);ctx.stroke();
      dot(0,Y,2.4+.45*Math.cos(phase),brass,1);
    }
    ctx.restore();
  }
  function tick(now){
    anim=0;
    if(!visible||document.hidden||still.matches)return;
    if(now-prev>=1000/36){prev=now;draw(now/1000)}
    anim=requestAnimationFrame(tick);
  }
  function start(){
    cancelAnimationFrame(anim);
    if(still.matches){draw(.38);return}
    if(visible&&!document.hidden)anim=requestAnimationFrame(tick);
  }
  function size(){
    const box=film.getBoundingClientRect(), head=copy.getBoundingClientRect(), area=hero.getBoundingClientRect();
    const vw=document.documentElement.clientWidth, stacked=box.top>=head.bottom-1;
    w=box.width;h=box.height;
    if(!w||!h)return;
    const cap=Math.min(w*.46,150);
    l=Math.max(4,Math.min(cap,box.left-(stacked?3:head.right+4)));
    r=Math.max(4,Math.min(cap,vw-box.right-3));
    t=Math.max(4,Math.min(66,box.top-(stacked?head.bottom:area.top)-4));
    b=Math.max(4,Math.min(60,area.bottom-box.bottom-37));
    
    l=r=Math.min(l,r);
    t=b=Math.min(t,b);
    small=l<62;
    dpr=Math.min(devicePixelRatio||1,small?1.75:2);
    surface.width=Math.ceil((w+l+r)*dpr);surface.height=Math.ceil((h+t+b)*dpr);
    Object.assign(surface.style,{left:-l+"px",top:-t+"px",width:w+l+r+"px",height:h+t+b+"px"});
    ctx.setTransform(dpr,0,0,dpr,0,0);
    background();draw(still.matches ? .38:performance.now()/1000);start();
  }
  function schedule(){cancelAnimationFrame(resize);resize=requestAnimationFrame(size)}
  if("ResizeObserver" in window){
    const observer=new ResizeObserver(schedule);
    [film,hero,copy].forEach(el=>observer.observe(el));
  }
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
  if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()}).observe(film);
  if(still.addEventListener)still.addEventListener("change",start);
  window.addEventListener("resize",schedule,{passive:true});
  document.addEventListener("visibilitychange",start);
  schedule();
})();
