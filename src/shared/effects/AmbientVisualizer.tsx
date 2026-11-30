import { useEffect, useRef } from "react";
import { usePlayerStore } from "../../features/player/store/playerStore";

// ── Shaders (GLSL ES 1.00, WebGL1) ──

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform float uTime;
uniform float uEnergy;
uniform vec2 uRes;
uniform vec3 uColA;
uniform vec3 uColB;

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = -1.0 + 2.0 * uv;
  float ar = uRes.x / uRes.y;

  // large soft drifting radial blobs
  vec2 c1 = vec2(0.5 + 0.38 * sin(uTime * 0.08), 0.5 + 0.38 * cos(uTime * 0.07));
  vec2 c2 = vec2(0.5 + 0.42 * cos(uTime * 0.05 + 1.3), 0.5 + 0.30 * sin(uTime * 0.09 + 2.0));
  float d1 = length(uv - c1);
  float d2 = length(uv - c2);
  float blob1 = exp(-d1 * d1 * 6.0) * 0.55;
  float blob2 = exp(-d2 * d2 * 5.0) * 0.40;

  vec3 q = vec3(p.x * ar, p.y, uTime * 0.06 * uEnergy);
  float n = fbm(q * 2.2 + uEnergy * 0.4);
  float n2 = fbm(q * 4.0 + 5.0);

  vec3 col = mix(uColB, uColA, smoothstep(0.15, 0.9, n) * 0.5 + 0.25);
  col += (uColA * blob1 + uColB * blob2) * (0.5 + 0.5 * uEnergy);
  col *= 0.6 + 0.5 * n2;

  // vignette
  float vig = smoothstep(1.35, 0.35, length(p));
  col *= mix(0.5, 1.0, vig);
  col *= 0.7 + 0.55 * uEnergy;

  gl_FragColor = vec4(col, 1.0);
}
`;

const ACCENT = [0.545, 0.361, 0.965]; // #8b5cf6
const FALLBACK_B = [0.22, 0.42, 0.5];

// extract two palette colors from a cover image via an 8x8 downsample
function coverPalette(url: string): Promise<[number[], number[]]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 8;
        c.height = 8;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve([ACCENT, FALLBACK_B]);
        ctx.drawImage(img, 0, 0, 8, 8);
        const { data } = ctx.getImageData(0, 0, 8, 8);
        let sr = 0, sg = 0, sb = 0;
        let br = 0, bg = 0, bb = 0, bL = -1;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
          sr += r; sg += g; sb += b;
          const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (L > bL) { bL = L; br = r; bg = g; bb = b; }
        }
        const n = data.length / 4;
        resolve([
          [sr / n, sg / n, sb / n],
          [br, bg, bb],
        ]);
      } catch {
        resolve([ACCENT, FALLBACK_B]);
      }
    };
    img.onerror = () => resolve([ACCENT, FALLBACK_B]);
    img.src = url;
  });
}

export function AmbientVisualizer({ coverUrl }: { coverUrl?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef<[number[], number[]]>([ACCENT, FALLBACK_B]);
  const energyRef = useRef(0);
  const statusRef = useRef(usePlayerStore.getState().status);

  // keep status current without re-initializing the GL context
  useEffect(() => {
    return usePlayerStore.subscribe((s) => {
      statusRef.current = s.status;
    });
  }, []);

  useEffect(() => {
    if (!coverUrl) {
      colorsRef.current = [ACCENT, FALLBACK_B];
      return;
    }
    let alive = true;
    coverPalette(coverUrl).then((c) => {
      if (alive) colorsRef.current = c;
    });
    return () => {
      alive = false;
    };
  }, [coverUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;

    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, VERT);
    gl.compileShader(vs);
    const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
    gl.shaderSource(fs, FRAG);
    gl.compileShader(fs);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "uTime");
    const uEnergy = gl.getUniformLocation(prog, "uEnergy");
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uColA = gl.getUniformLocation(prog, "uColA");
    const uColB = gl.getUniformLocation(prog, "uColB");

    let raf = 0;
    let start = performance.now();
    let last = start;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
        gl.viewport(0, 0, pw, ph);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && document.visibilityState === "visible";
    });
    io.observe(canvas);
    const onVis = () => {
      visible = document.visibilityState === "visible";
    };
    document.addEventListener("visibilitychange", onVis);

    const targetEnergy = () =>
      statusRef.current === "playing" ? 1
        : statusRef.current === "buffering" ? 0.5
        : statusRef.current === "paused" ? 0.15
        : 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const e = energyRef.current;
      energyRef.current = e + (targetEnergy() - e) * (1 - Math.exp(-dt * 3));

      if (!visible) return;
      const t = (now - start) / 1000;
      gl.uniform1f(uTime, t);
      gl.uniform1f(uEnergy, energyRef.current);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      const [a, b] = colorsRef.current;
      gl.uniform3f(uColA, a[0], a[1], a[2]);
      gl.uniform3f(uColB, b[0], b[1], b[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block" }} />
    </div>
  );
}
