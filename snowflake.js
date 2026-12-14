(function () {
  if (document.getElementById("canvas-nieve-navidad")) return;

  const isMobile = window.innerWidth < 768;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // === SETTINGS ===
  const config = {
    darkSnowPath: "./src/snowflakeWhite.svg",
    whiteSnowPath: "./src/snowflakeDark.svg",
    amount: isMobile ? 30 : 120,
    baseSpeed: 64,
    windAngle: 85,
    turbulence: isMobile ? 0.5 : 1.0,
    maxRotationSpeed: 2.0,
    minSize: 8,
    maxSize: 26,
    minOpacity: 0.2,
    maxOpacity: 0.8,
    // Stacking: the snow is an overlay above the page content, so it also falls in
    // front of the gallery grid images. #smooth-content carries a GSAP ScrollSmoother
    // transform and is therefore a stacking context that contains both the desktop
    // nav and the mobile chrome (menu 1000, header 1001, button 1002), so those
    // values do not compete at root level and this one also paints over the top bar
    // and the mobile menu. Only the overlays listed below stay above it.
    zIndex: 1,
    // Gallery viewer (gallery.css): only while it is open the snow rises to the
    // gap between the blurred backdrop (3) and the viewer content (5/6/10), so
    // the flakes stay crisp over the blur and behind the panel and controls.
    viewerZIndex: 4,
    // Services modals (services.css): the shared blur layer sits at 6 and the
    // modal panel at 8, so this same gap keeps the flakes crisp over the blur
    // and behind the panel only while a modal is open.
    modalZIndex: 7,
  };

  let canvas, ctx, cssWidth, cssHeight;
  const flakes = [];

  let windVec = { x: 0, y: 0 };
  updateWindVector(config.windAngle);

  // Imágenes
  const imgWhite = new Image();
  const imgDark = new Image();
  let currentImage = null;

  // (Delta Time)
  let lastTime = 0;
  let running = false;
  let rafId = null;
  let resizeTimer = null;

  function updateWindVector(angleDeg) {
    const rad = (angleDeg * Math.PI) / 180;
    windVec.x = Math.cos(rad);
    windVec.y = Math.sin(rad);
  }

  // --- Gestión de Tema ---
  function getThemeImage() {
    // The dark-mode class is painted before first paint, while localStorage is
    // only written on window.onload: read the class so a first visit is right.
    const isDark =
      document.documentElement.classList.contains("dark-mode") ||
      (document.body && document.body.classList.contains("dark-mode"));

    // imgWhite holds the white snowflake (dark theme), imgDark the gray one.
    return isDark ? imgWhite : imgDark;
  }

  function updateTheme() {
    currentImage = getThemeImage();
  }

  // Función global para llamar desde el toggle de tema
  window.updateSnowTheme = updateTheme;

  // --- Canvas ---
  function createCanvas() {
    canvas = document.createElement("canvas");
    canvas.id = "canvas-nieve-navidad";
    Object.assign(canvas.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: config.zIndex,
    });
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d", { alpha: true });

    resize();
  }

  function resize() {
    cssWidth = window.innerWidth;
    cssHeight = window.innerHeight;

    canvas.width = Math.floor(cssWidth * dpr);
    canvas.height = Math.floor(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // --- Clase Copo ---
  class Flake {
    constructor() {
      this.init(true);
    }

    init(randomY = false) {
      this.x = Math.random() * cssWidth;
      this.y = randomY ? Math.random() * cssHeight : -config.maxSize - 10;

      // PARALAJE: El tamaño define la velocidad y opacidad.
      const depth = Math.random();

      this.size = config.minSize + depth * (config.maxSize - config.minSize);

      // Velocidad basada en profundidad
      const speedMult = 0.5 + depth * 0.8;
      this.speed = config.baseSpeed * speedMult;

      // Turbulencia
      this.turbulenceAngle = Math.random() * Math.PI * 2;
      this.turbulenceSpeed = (0.5 + Math.random()) * 2; // Rads por segundo
      this.amplitude = config.turbulence * (depth * 20);

      // Rotación
      this.rotation = Math.random() * Math.PI * 2;
      this.spinSpeed = (Math.random() - 0.5) * config.maxRotationSpeed;

      this.alpha =
        config.minOpacity + depth * (config.maxOpacity - config.minOpacity);
    }

    update(dt) {
      this.turbulenceAngle += this.turbulenceSpeed * dt;

      // Movimiento
      const sway = Math.cos(this.turbulenceAngle) * this.amplitude * dt; // Oscilación lateral
      const windX = windVec.x * this.speed * dt;
      const windY = windVec.y * this.speed * dt;

      this.x += windX + sway;
      this.y += windY; // Gravedad/Viento vertical

      this.rotation += this.spinSpeed * dt;

      // Reciclaje (Resetear si sale de pantalla)
      const buffer = config.maxSize + 20;

      if (this.y > cssHeight + buffer) {
        this.init(false);
      } else if (this.x > cssWidth + buffer) {
        this.x = -buffer;
      } else if (this.x < -buffer) {
        this.x = cssWidth + buffer;
      }
    }

    draw() {
      // No dibujar si está fuera de vista
      if (this.y < -config.maxSize * 2) return;

      ctx.save();
      ctx.globalAlpha = this.alpha;
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.drawImage(
        currentImage,
        -this.size / 2,
        -this.size / 2,
        this.size,
        this.size
      );
      ctx.restore();
    }
  }

  // --- Loop Principal ---
  function loop(timestamp) {
    if (!running) return;

    // Calcular Delta Time (dt) en segundos
    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    ctx.clearRect(0, 0, cssWidth, cssHeight);

    for (let i = 0; i < flakes.length; i++) {
      flakes[i].update(dt);
      flakes[i].draw();
    }

    rafId = requestAnimationFrame(loop);
  }

  // --- Eventos y Control ---
  function onResize() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  }

  function onVisibilityChange() {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(rafId);
    } else {
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function setZIndex(value) {
    if (canvas) canvas.style.zIndex = value;
  }

  // Superposiciones que suben la nieve: el visor de la galería (4) y los modales
  // de servicios (7). Cada una se registra una sola vez y el z-index se
  // recalcula desde config.zIndex, así abrir y cerrar en cualquier orden deja la
  // nieve en su valor base al final. El cambio es idempotente: repetir un aviso
  // no altera el resultado.
  const raisedLayers = new Map();

  function syncZIndex() {
    let value = config.zIndex;
    raisedLayers.forEach(function (layerZIndex) {
      if (layerZIndex > value) value = layerZIndex;
    });
    setZIndex(value);
  }

  function raiseSnow(layer, value) {
    raisedLayers.set(layer, value);
    syncZIndex();
  }

  function lowerSnow(layer) {
    if (raisedLayers.delete(layer)) syncZIndex();
  }

  // El visor de la galería avisa al abrir y al cerrar; en el resto del sitio no
  // se dispara y la nieve sigue en su valor base (1). Como todas las rutas de cierre del visor
  // pasan por el mismo botón que dispara viewerClose, aquí queda cubierto
  // cualquier cierre (botón, Escape o clic en el fondo desenfocado).
  function onViewerOpen() {
    raiseSnow("viewer", config.viewerZIndex);
  }

  function onViewerClose() {
    lowerSnow("viewer");
  }

  // Los modales de servicios avisan igual (main.js observa el display de los
  // seis), así que el aviso cubre ×, clic en el fondo, Escape y cualquier JS que
  // oculte un modal: el estado se deriva del DOM, no de la ruta de cierre.
  function onModalOpen() {
    raiseSnow("services-modal", config.modalZIndex);
  }

  function onModalClose() {
    lowerSnow("services-modal");
  }

  // --- Inicialización ---
  async function init() {
    createCanvas();

    // Cargar imágenes. Un asset que falla no debe colgar la animación.
    const load = (img, src) =>
      new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = () => {
          console.warn("Error cargando nieve", src);
          resolve();
        };
        img.src = src;
      });

    await Promise.all([
      load(imgWhite, config.whiteSnowPath),
      load(imgDark, config.darkSnowPath),
    ]);

    updateTheme();

    // Crear copos
    for (let i = 0; i < config.amount; i++) {
      flakes.push(new Flake());
    }

    // Listeners
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange, {
      passive: true,
    });
    document.addEventListener("viewerOpen", onViewerOpen, { passive: true });
    document.addEventListener("viewerClose", onViewerClose, { passive: true });
    document.addEventListener("servicesModalOpen", onModalOpen, {
      passive: true,
    });
    document.addEventListener("servicesModalClose", onModalClose, {
      passive: true,
    });

    window.addEventListener(
      "storage",
      (e) => {
        if (e.key === "theme") updateTheme();
      },
      { passive: true }
    );

    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
