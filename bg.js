/* Background light: a slowly flowing rose/steel band that bends toward the cursor,
   turns as you scroll, and has faint swaying leaf shadows over it (inspired by berryreader.com).
   One small WebGL shader, no dependencies. Falls back to the static CSS band. */
(() => {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "bg-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return;

  const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const FRAG = `
  precision mediump float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform vec2 uMouse;   // 0..1, eased
  uniform float uScroll; // 0..1 down the page

  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
  }
  float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a * noise(p); p = p * 2.02 + 7.3; a *= .5; } return v; }

  void main(){
    float aspect = uRes.x / uRes.y;
    vec2 uv = gl_FragCoord.xy / uRes;
    vec2 p = (uv - .5) * vec2(aspect, 1.);
    vec2 m = (uMouse - .5) * vec2(aspect, 1.);
    float t = uTime;

    // Cursor gently pulls the light toward it
    vec2 toM = m - p;
    p += toM * .22 * exp(-dot(toM, toM) * 2.2);

    // Band direction turns and slides as you scroll
    float ang = radians(-32. + uScroll * 24.);
    vec2 dir = vec2(cos(ang), sin(ang));
    vec2 nrm = vec2(-dir.y, dir.x);
    float along = dot(p, dir);
    float across = dot(p, nrm) + .08 - uScroll * .35;

    // Slow flowing edges
    across += (fbm(vec2(along * 1.3 + t * .035, t * .02)) - .5) * .42;
    float band = exp(-across * across / .035);
    float halo = exp(-across * across / .22) * .3;

    // Colour drifts along the band between dusty rose and steel blue
    vec3 rose = vec3(.65, .37, .43);
    vec3 steel = vec3(.43, .52, .59);
    float mixer = smoothstep(.25, .75, fbm(vec2(along * .9 - t * .02, 3.1)));
    vec3 light = mix(rose, steel, mixer);

    // Faint leaf shadows swaying over the light (berryreader-style)
    vec2 lp = p * 2.4;
    lp += vec2(sin(t * .45 + lp.y * 1.7), cos(t * .38 + lp.x * 1.3)) * .06;
    float leaves = smoothstep(.48, .62, fbm(lp + vec2(t * .015, 0.)));
    float shade = 1. - leaves * .3;

    // Soft glow under the cursor
    float glow = exp(-dot(toM, toM) * 6.) * .07;

    vec3 base = vec3(.106, .102, .11);
    vec3 col = base + light * (band * .5 + halo * .35) * shade + rose * glow;
    gl_FragColor = vec4(col, 1.);
  }`;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn(err);
    return;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["uRes", "uTime", "uMouse", "uScroll"].forEach((k) => (U[k] = gl.getUniformLocation(prog, k)));

  document.body.prepend(canvas);
  document.documentElement.classList.add("has-bg-gl");

  // It's all soft light, so render small and let the browser scale it up
  const SCALE = 0.33;
  const resize = () => {
    canvas.width = Math.max(1, Math.round(innerWidth * SCALE));
    canvas.height = Math.max(1, Math.round(innerHeight * SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
  };
  addEventListener("resize", resize);
  resize();

  // Cursor (eased); with no cursor it drifts on its own
  const target = { x: 0.62, y: 0.55 };
  const mouse = { x: 0.62, y: 0.55 };
  let hasPointer = false;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    hasPointer = true;
    target.x = e.clientX / innerWidth;
    target.y = 1 - e.clientY / innerHeight;
  }, { passive: true });

  let scroll = 0;
  const readScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    return max > 0 ? scrollY / max : 0;
  };

  const start = performance.now();
  let last = 0;
  let raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return; // ~30fps is plenty for slow light
    last = now;
    const t = (now - start) / 1000;
    if (!hasPointer) {
      target.x = 0.6 + Math.sin(t * 0.13) * 0.18;
      target.y = 0.5 + Math.cos(t * 0.11) * 0.16;
    }
    mouse.x += (target.x - mouse.x) * 0.05;
    mouse.y += (target.y - mouse.y) * 0.05;
    scroll += (readScroll() - scroll) * 0.08;
    gl.uniform1f(U.uTime, t);
    gl.uniform2f(U.uMouse, mouse.x, mouse.y);
    gl.uniform1f(U.uScroll, scroll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  raf = requestAnimationFrame(frame);

  // Pause when the tab isn't visible
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) raf = requestAnimationFrame(frame);
  });
})();
