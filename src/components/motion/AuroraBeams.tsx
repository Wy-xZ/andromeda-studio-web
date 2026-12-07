import { useEffect, useRef } from 'react';
import { Mesh, Program, Renderer, Triangle } from 'ogl';

const VERTEX_SHADER = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMouse;
uniform float uMouseActive;

varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);

  // Aspect-corrected coordinates centered at (0, 0)
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

  // Subtle interactive warp toward the cursor
  vec2 toMouse = p - m;
  float distMouse = length(toMouse);
  float mouseInfluence = exp(-distMouse * 2.1) * uMouseActive;
  p -= toMouse * mouseInfluence * 0.14;

  // Rotate into diagonal volumetric beam space (~ -42 deg, Raycast-style)
  float angle = -0.74;
  float c = cos(angle);
  float s = sin(angle);
  vec2 beamUv = mat2(c, -s, s, c) * p;

  float t = uTime * 0.48;

  // Organic aurora ribbon displacement (livelier flowing waves)
  float flow1 = fbm(vec2(beamUv.x * 1.75 + t * 0.65, beamUv.y * 0.9 - t * 0.45));
  float flow2 = fbm(vec2(beamUv.x * 2.5 - t * 0.5, beamUv.y * 1.2 + t * 0.35));

  // Layered diagonal light beams with traveling pulses
  float ribbons = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float offset = -0.62 + fi * 0.24;
    float wave = sin(beamUv.y * (2.0 + fi * 0.25) + t * (1.25 + fi * 0.16) + flow1 * 2.7) * 0.105;
    float dist = abs(beamUv.x - offset - wave - (flow2 - 0.5) * 0.16);

    // Balanced soft core + wide atmospheric halo (never blown out)
    float core = exp(-dist * dist * (42.0 + fi * 5.0));
    float halo = exp(-dist * 6.5) * 0.26;
    float pulse = 0.55 + 0.45 * sin(beamUv.y * 2.2 - t * (1.5 + fi * 0.2) + fi * 1.9);
    float alongFade = smoothstep(1.35, 0.08, abs(beamUv.y + sin(fi * 1.6 + t * 0.6) * 0.22));
    ribbons += (core * 0.48 + halo) * alongFade * pulse;
  }

  // Soft aurora veil across the field
  float auroraCurtain = fbm(vec2(p.x * 1.45 + t * 0.36, p.y * 1.75 - t * 0.3 + flow1));
  float centerMask = exp(-dot(p * vec2(0.78, 1.0), p * vec2(0.78, 1.0)) * 1.25);

  // Subtle center dimming so hero typography & logo remain crisp and readable
  float textReadabilityMask = mix(0.68, 1.0, smoothstep(0.08, 0.55, length(p * vec2(0.85, 1.25))));

  // Andromeda Palette: Deep Indigo, Electric Violet (#6c63ff), Periwinkle (#9fa4ff), Ice Cyan
  vec3 colIndigo = vec3(0.16, 0.12, 0.52);
  vec3 colViolet = vec3(0.424, 0.388, 1.0);
  vec3 colPeriwinkle = vec3(0.624, 0.643, 1.0);
  vec3 colCyan = vec3(0.36, 0.68, 0.98);

  vec3 color = vec3(0.0);
  color += colIndigo * auroraCurtain * centerMask * 0.68;
  color += colViolet * ribbons * 0.46;
  color += colPeriwinkle * pow(ribbons, 1.8) * 0.26;
  color += colCyan * smoothstep(0.62, 1.35, ribbons + flow2 * 0.32) * 0.18;

  // Interactive cursor glow (subtle, balanced)
  color += mix(colViolet, colPeriwinkle, 0.5) * mouseInfluence * 0.18;
  color *= textReadabilityMask;

  // Subtle film grain to prevent gradient banding
  float grain = (hash(uv * uResolution + fract(uTime) * 100.0) - 0.5) * 0.015;
  color += grain;

  // Vignette fade so edges blend seamlessly into #07070c
  float edgeX = smoothstep(0.0, 0.2, uv.x) * smoothstep(1.0, 0.8, uv.x);
  float edgeY = smoothstep(0.0, 0.24, uv.y) * smoothstep(1.0, 0.88, uv.y);
  float alpha = clamp((ribbons * 0.52 + auroraCurtain * centerMask * 0.35 + mouseInfluence * 0.14) * edgeX * edgeY * textReadabilityMask, 0.0, 0.62);

  gl_FragColor = vec4(color * edgeX * edgeY, alpha);
}
`;

export function AuroraBeams({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: Renderer | null = null;
    let rafId = 0;

    try {
      renderer = new Renderer({
        alpha: true,
        antialias: true,
        dpr: Math.min(window.devicePixelRatio || 1, 1.75),
      });
    } catch {
      return;
    }

    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.canvas.style.width = '100%';
    gl.canvas.style.height = '100%';
    gl.canvas.style.display = 'block';
    container.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: VERTEX_SHADER,
      fragment: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: [container.clientWidth || 1, container.clientHeight || 1] },
        uMouse: { value: [0.5, 0.5] },
        uMouseActive: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const mesh = new Mesh(gl, { geometry, program });

    const resize = () => {
      if (!renderer || !container) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) return;
      renderer.setSize(width, height);
      program.uniforms.uResolution.value = [width, height];
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const targetMouse = { x: 0.5, y: 0.5, active: 0 };
    const currentMouse = { x: 0.5, y: 0.5, active: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1.0 - (e.clientY - rect.top) / rect.height;
      targetMouse.x = Math.min(1, Math.max(0, nx));
      targetMouse.y = Math.min(1, Math.max(0, ny));
      targetMouse.active = 1;
    };

    const onPointerLeave = () => {
      targetMouse.active = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    const start = performance.now();
    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const elapsed = prefersReducedMotion ? 0 : (now - start) * 0.001;

      currentMouse.x += (targetMouse.x - currentMouse.x) * 0.06;
      currentMouse.y += (targetMouse.y - currentMouse.y) * 0.06;
      currentMouse.active += (targetMouse.active - currentMouse.active) * 0.05;

      program.uniforms.uTime.value = elapsed;
      program.uniforms.uMouse.value = [currentMouse.x, currentMouse.y];
      program.uniforms.uMouseActive.value = currentMouse.active;

      renderer?.render({ scene: mesh });
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      if (gl.canvas.parentNode === container) {
        container.removeChild(gl.canvas);
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{
        background:
          'radial-gradient(ellipse 68% 54% at 50% 44%, rgba(108, 99, 255, 0.14), rgba(159, 164, 255, 0.04) 50%, transparent 78%)',
      }}
    />
  );
}
