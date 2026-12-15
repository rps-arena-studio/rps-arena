// Fond animé en WebGL : tourbillon façon tapis de jeu, en aplats pixelisés + teinte qui vire au rouge en mort subite.
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform float heat;
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  float d=length(uv);
  float a=atan(uv.y,uv.x)+t*.06+ .9/(d+.35);
  vec2 q=vec2(cos(a),sin(a))*d*3.;
  for(int i=0;i<4;i++){q+=.55*vec2(sin(q.y*1.3+t*.25),cos(q.x*1.1-t*.2));}
  float v=.5+.5*sin(q.x+q.y);
  v=floor(v*7.)/7.; // aplats posterisés : look pixel art, pas de dégradé
  vec3 cool=mix(vec3(.10,.05,.20),vec3(.04,.30,.36),smoothstep(.15,.55,v));
  cool=mix(cool,vec3(.55,.10,.32),smoothstep(.6,.95,v));
  vec3 hot=mix(vec3(.20,.03,.06),vec3(.62,.10,.08),smoothstep(.15,.55,v));
  hot=mix(hot,vec3(.85,.45,.08),smoothstep(.6,.95,v));
  vec3 col=mix(cool,hot,heat);
  col*=1.-.6*floor(smoothstep(.45,1.3,d)*4.)/4.;
  gl_FragColor=vec4(col,1.);
}`;

export function startBackground(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  let heat = 0;
  let target = 0;
  if (!gl) {
    canvas.style.background = 'radial-gradient(#2a2148,#0d0a18)';
    return { setHeat: (_: number) => {} };
  }
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(prog, 'r');
  const uT = gl.getUniformLocation(prog, 't');
  const uH = gl.getUniformLocation(prog, 'heat');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PIX = 6; // rendu basse résolution, étiré en pixelated : look arcade

  const resize = () => {
    canvas.width = Math.ceil(innerWidth / PIX);
    canvas.height = Math.ceil(innerHeight / PIX);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  addEventListener('resize', resize);
  resize();
  const t0 = performance.now();
  const frame = (now: number) => {
    heat += (target - heat) * 0.03;
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, reduce ? 0 : (now - t0) / 1000);
    gl.uniform1f(uH, heat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { setHeat: (h: number) => { target = h; } };
}
