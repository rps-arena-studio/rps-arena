// Fond animé en WebGL : tourbillon façon tapis de jeu, en aplats pixelisés + teinte qui vire au rouge en mort subite.
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
// Nuit violette : ciel noir, poussière d'étoiles qui scintille, halo violet au centre (rouge en mort subite).
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform float heat;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  vec3 glowC=mix(vec3(.42,.22,.95),vec3(.95,.18,.28),heat);
  float d=length(uv*vec2(.8,1.1)-vec2(0.,.05));
  vec3 col=vec3(.012,.008,.03);
  col+=glowC*.22*exp(-d*d*3.5);
  col+=glowC*.08*exp(-abs(uv.x)*7.)*smoothstep(-.6,.5,uv.y);
  vec2 g=floor(gl_FragCoord.xy);
  float s=h(g);
  if(s>.985){float tw=.5+.5*sin(t*(1.5+s*3.)+s*40.);col+=vec3(.75,.7,1.)*tw*(s-.985)*45.;}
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
  const PIX = 3; // basse résolution étirée sans flou : étoiles en gros pixels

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
