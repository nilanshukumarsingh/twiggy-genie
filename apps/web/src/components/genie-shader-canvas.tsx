"use client";

import React, { useEffect, useRef } from "react";

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

/**
 * Real-time domain-warped fBM (fractal Brownian motion) GLSL shader.
 * Creates a smooth, silky ember-and-obsidian energy field that bends toward the cursor.
 */
const FRAGMENT_SHADER = `
  precision highp float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_dark;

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
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 st = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    vec2 m = (u_mouse - 0.5) * 2.0;

    // Gentle gravitational pull toward pointer
    vec2 toMouse = st - m * 0.55;
    float dist = length(toMouse);
    st -= toMouse * exp(-dist * 2.2) * 0.14;

    float t = u_time * 0.16;

    // Two-stage domain warping
    vec2 q = vec2(
      fbm(st + vec2(0.0, 0.0) + t),
      fbm(st + vec2(5.2, 1.3) - t * 0.8)
    );
    vec2 r = vec2(
      fbm(st + 2.8 * q + vec2(1.7, 9.2) + t * 0.45),
      fbm(st + 2.8 * q + vec2(8.3, 2.8) + t * 0.35)
    );

    float f = fbm(st + 2.1 * r);

    // Subtle concentric polar wave ripple
    float ripple = 0.04 * sin(dist * 10.0 - u_time * 1.4) * exp(-dist * 1.1);
    float energy = clamp(f * 1.15 + ripple, 0.0, 1.0);

    vec3 darkBg = vec3(0.042, 0.047, 0.064);
    vec3 lightBg = vec3(0.965, 0.965, 0.978);

    vec3 ember = vec3(1.0, 0.353, 0.212);   // #FF5A36
    vec3 gold  = vec3(1.0, 0.62, 0.28);     // #FF9E47
    vec3 rose  = vec3(0.82, 0.12, 0.29);    // #D11F4A

    vec3 flowDark = mix(darkBg, rose * 0.55, smoothstep(0.25, 0.68, energy));
    flowDark = mix(flowDark, ember * 0.82, smoothstep(0.48, 0.86, length(q)));
    flowDark = mix(flowDark, gold * 0.72, smoothstep(0.68, 1.0, energy * length(r)));

    vec3 flowLight = mix(lightBg, vec3(1.0, 0.88, 0.83), smoothstep(0.28, 0.78, energy));
    flowLight = mix(flowLight, vec3(1.0, 0.79, 0.67), smoothstep(0.58, 0.95, length(q)));

    vec3 color = mix(flowLight, flowDark, u_dark);

    // Soft vignette to keep hero typography razor-sharp
    float vig = 1.0 - smoothstep(0.45, 1.35, length(st));
    color = mix(mix(lightBg, darkBg, u_dark), color, mix(0.45, 0.88, vig));

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function GenieShaderCanvas({ darkMode }: { darkMode: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const darkRef = useRef(darkMode ? 1 : 0);

  useEffect(() => {
    darkRef.current = darkMode ? 1 : 0;
  }, [darkMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(prog, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_resolution");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uDark = gl.getUniformLocation(prog, "u_dark");

    let mouseX = 0.5;
    let mouseY = 0.5;
    let targetX = 0.5;
    let targetY = 0.5;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX / window.innerWidth;
      targetY = 1.0 - e.clientY / window.innerHeight;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    const start = performance.now();

    const render = (now: number) => {
      mouseX += (targetX - mouseX) * 0.05;
      mouseY += (targetY - mouseY) * 0.05;
      const elapsed = reduced ? 2.5 : (now - start) / 1000;

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.uniform1f(uDark, darkRef.current);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!reduced) raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
