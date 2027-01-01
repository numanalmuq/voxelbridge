// Interactive WebGL version of the home_island illustration bundled with the app.
// Keep the original render until the visitor rotates the model.
(() => {
  const root = document.getElementById('island');
  const canvas = root.querySelector('canvas');
  const poster = root.querySelector('img');
  const hint = document.querySelector('.rotate');
  let gl;
  try { gl = canvas.getContext('webgl', {alpha:true, antialias:true}); }
  catch { return; }
  if (!gl) return;

  const fallback = () => {
    poster.hidden = false;
    canvas.hidden = true;
    hint.hidden = true;
  };
  canvas.addEventListener('webglcontextlost', fallback);
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function activate(vertices, texture) {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER,
      'attribute vec4 position; attribute vec2 texCoord; uniform float yaw;' +
      'varying mediump vec2 uv; varying mediump float light; varying mediump float y;' +
      'void main(){vec3 p=position.xyz-32.0;float s=sin(yaw),c=cos(yaw);' +
      'float d=p.x*s+p.z*c; float up=p.y*.913545-d*.406737;' +
      'gl_Position=vec4((p.x*c-p.z*s)/18.0,up/18.0,-(p.y*.406737+d*.913545)/40.0,1.0);' +
      'uv=texCoord;light=position.w/200.0;y=p.y;}'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER,
      'precision mediump float; uniform sampler2D tex;' +
      'varying mediump vec2 uv; varying mediump float light; varying mediump float y;' +
      'void main(){vec3 t=texture2D(tex,uv).rgb;vec3 c=t*light;' +
      'if(t.r>.965&&t.g>.72&&t.b<.56)c=vec3(1.,t.g,t.b*.87);' +
      'else if(t.b>.7&&t.r<.41&&y<0.)c+=vec3(.02,.07,.08);' +
      'else c+=vec3(0.,.032,.106)*max(0.,1.-light);gl_FragColor=vec4(c,1.);}'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    function buffer(target, data) {
      gl.bindBuffer(target, gl.createBuffer());
      gl.bufferData(target, data, gl.STATIC_DRAW);
    }
    buffer(gl.ARRAY_BUFFER, vertices);
    const pos = gl.getAttribLocation(program,'position');
    const uv = gl.getAttribLocation(program,'texCoord');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos,4,gl.UNSIGNED_BYTE,false,8,0);
    gl.enableVertexAttribArray(uv);
    gl.vertexAttribPointer(uv,2,gl.UNSIGNED_SHORT,true,8,4);
    const idx = new Uint16Array(vertices.length / 32 * 6);
    for (let i=0,v=0; i<idx.length; i+=6,v+=4) idx.set([v,v+1,v+2,v,v+2,v+3],i);
    buffer(gl.ELEMENT_ARRAY_BUFFER, idx);
    const target = gl.TEXTURE_2D;
    gl.bindTexture(target, gl.createTexture());
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);
    const yaw = gl.getUniformLocation(program,'yaw');
    let angle = 28, pointer, x, next = 0;
    function draw() {
      next = 0;
      if (gl.isContextLost()) return;
      const side = Math.min(1440, Math.ceil(root.clientWidth * Math.max(1.5,devicePixelRatio)));
      if (canvas.width !== side || canvas.height !== side) {
        canvas.width = canvas.height = side;
        gl.viewport(0,0,side,side);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(yaw, angle*Math.PI/180);
      gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
      if (gl.getError() !== gl.NO_ERROR) return fallback();
      poster.hidden = true;
      canvas.setAttribute('aria-valuenow', String(Math.round(angle) % 360));
    }
    function rotate(delta) {
      angle = ((angle + delta) % 360 + 360) % 360;
      if (!next) next = requestAnimationFrame(draw);
    }
    canvas.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer=e.pointerId;
      x=e.clientX;
      canvas.setPointerCapture(pointer);
    };
    canvas.onpointermove = e => {
      if (pointer !== e.pointerId) return;
      rotate((x - e.clientX)*210/root.clientWidth);
      x=e.clientX;
    };
    canvas.onlostpointercapture = () => { pointer=undefined; };
    canvas.onkeydown = e => {
      const delta = {ArrowLeft:-10, ArrowRight:10, ArrowUp:10, ArrowDown:-10, Home:-angle, End:359-angle}[e.key];
      if (delta !== undefined) { e.preventDefault(); rotate(delta); }
    };
    addEventListener('resize', () => { if (poster.hidden) rotate(0); });
    if (gl.isContextLost()) return;
    canvas.hidden = false;
    hint.hidden = false;
  }

  // A separate script avoids cross-origin fetches when previewing a local file.
  const data = document.createElement('script');
  data.src='assets/model.js';
  data.onload = () => {
    const [encoded, url] = window.islandMesh;
    delete window.islandMesh;
    const texture = new Image();
    texture.onload = () => {
      try { activate(Uint8Array.from(atob(encoded), c=>c.charCodeAt(0)),texture); }
      catch { fallback(); }
    };
    texture.src=url;
  };
  window.addEventListener('load', () => document.head.append(data), {once:true});
})();
