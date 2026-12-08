// Global seasonal effects loader for every page.
// Change this single value to swap the effect across the whole site:
//   0 = effects disabled
//   1 = Halloween (bat swarm)
//   2 = Christmas (snowfall)
(function () {
  const SEASONAL_EFFECT = 2;

  const EFFECT_SCRIPTS = {
    1: "batSwarm.js",
    2: "snowflake.js",
  };

  const source = EFFECT_SCRIPTS[SEASONAL_EFFECT];
  if (!source) return;

  // The effect scripts guard on their own canvas id, so a second load is a no-op.
  const script = document.createElement("script");
  script.src = source + "?v=1.1";
  script.defer = true;
  document.head.appendChild(script);
})();
