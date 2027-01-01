'use strict';
// This small viewer reads only the textured quads in the bundled 0.7.4 sample.
(() => {
  const pack = window.furniturePack;
  if (!pack) return;
  delete window.furniturePack;
  const get = id => document.getElementById(id);
  const canvas = get('furniture');
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return;
  const palettes = [
    ['14181F','Bawaan'],['000000','Hitam'],['FFFFFF','Putih'],
    ['BAC2CA','Abu-abu'],['A7D9FA','Langit'],['B5EBD4','Mint'],
    ['F3DDBD','Pasir'],['C9B8F2','Lavender'],['00FF00','Hijau']
  ];
  const points = [null], coords = [null], faces = [];
  function parse() {
    let layer;
    for (const line of pack.obj.trim().split('\n')) {
      const [key,...values] = line.trim().split(/\s+/);
      if (key === 'o') layer = values[0];
      if (key === 'v') points.push(values.map(Number));
      if (key === 'vt') coords.push([+values[0], 1-values[1]]);
      if (key !== 'f') continue;
      const corners = values.map(pair => pair.split('/').map(Number));
      const [a,b,,d] = corners.map(([v]) => points[v]);
      const [uv,uvB,,uvD] = corners.map(([,t]) => coords[t]);
      // The sample consists entirely of parallelograms. One basis works for
      // both projected positions and UVs, including reversed texture axes.
      const ab = b.map((x,i) => x-a[i]), ad = d.map((x,i) => x-a[i]);
      const nx = ab[1]*ad[2]-ab[2]*ad[1], ny = ab[2]*ad[0]-ab[0]*ad[2];
      const nz = ab[0]*ad[1]-ab[1]*ad[0];
      const light = (.82*Math.abs(nx)+1.06*Math.abs(ny)+.93*Math.abs(nz)) / Math.hypot(nx,ny,nz);
      faces.push({layer,indices:corners.map(c=>c[0]),light,uv,
        du:uvB[0]-uv[0],dv:uvD[0]-uv[0],eu:uvB[1]-uv[1],ev:uvD[1]-uv[1]});
    }
  }

  async function loadAtlas(name) {
    const image = new Image();
    image.src = pack[name];
    await image.decode();
    const source = document.createElement('canvas');
    source.width = image.naturalWidth;
    source.height = image.naturalHeight;
    const context = source.getContext('2d');
    context.drawImage(image,0,0);
    return context.getImageData(0,0,source.width,source.height);
  }

  let angle = 26, selected = 'all', bg = 'A7D9FA', pending = 0;
  const textures = {};
  // Smaller preview while dragging. Only allocate the two buffers once.
  const full = ctx.createImageData(canvas.width,canvas.height);
  const quick = ctx.createImageData(canvas.width/2,canvas.height/2);
  const depth = new Float32Array(canvas.width*canvas.height);
  let dragging=false;
  function draw() {
    const frame=dragging?quick:full;
    const {width:w,height:h,data}=frame;
    if (canvas.width!==w) { canvas.width=w; canvas.height=h; }
    pending = 0;
    const color = parseInt(bg,16);
    for(let i=0;i<data.length;i+=4) {
      data[i]=color>>16; data[i+1]=(color>>8)&255; data[i+2]=color&255; data[i+3]=255;
    }
    depth.fill(-Infinity,0,w*h);
    const s = Math.sin(angle*Math.PI/180), c = Math.cos(angle*Math.PI/180);
    const st = Math.sin(.47), ct = Math.cos(.47);
    const projected = points.map(p => {
      if (!p) return null;
      const [x,y,z] = p, far = x*s+z*c;
      return [x*c-z*s, far*st-y*ct, y*st+far*ct];
    });
    // Use the same camera bounds on all three layers, including hidden vertices.
    const xs = projected.slice(1).map(p=>p[0]), ys = projected.slice(1).map(p=>p[1]);
    const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
    const scale = Math.min(w*.9/(maxX-minX),h*.86/(maxY-minY));
    for (const p of projected.slice(1)) {
      p[0] = w/2+(p[0]-(minX+maxX)/2)*scale;
      p[1] = h/2+(p[1]-(minY+maxY)/2)*scale;
    }
    for (const face of faces) {
      if (selected !== 'all' && selected !== face.layer) continue;
      const {data:tex,width:tw,height:th} = textures[face.layer];
      const [a,b,k,d] = face.indices.map(i=>projected[i]);
      const bx=b[0]-a[0], by=b[1]-a[1], bz=b[2]-a[2];
      const dx=d[0]-a[0], dy=d[1]-a[1], dz=d[2]-a[2];
      const det=bx*dy-by*dx;
      if(Math.abs(det)<.001) continue;
      const x0=Math.floor(Math.min(a[0],b[0],k[0],d[0])), x1=Math.ceil(Math.max(a[0],b[0],k[0],d[0]));
      const y0=Math.floor(Math.min(a[1],b[1],k[1],d[1])), y1=Math.ceil(Math.max(a[1],b[1],k[1],d[1]));
      const {uv,du,dv,eu,ev,light} = face;
      for(let y=y0;y<y1;y++) {
        const py=y+.5-a[1];
        for(let x=x0;x<x1;x++) {
          const px=x+.5-a[0];
          const u=(px*dy-py*dx)/det, v=(py*bx-px*by)/det;
          if(u<-.00001 || v<-.00001 || u>1.00001 || v>1.00001) continue;
          const index=y*w+x, z=a[2]+u*bz+v*dz;
          if(z<=depth[index]) continue;
          const tx=((uv[0]+u*du+v*dv)*tw)|0;
          const ty=((uv[1]+u*eu+v*ev)*th)|0;
          const t=4*(ty*tw+tx);
          if(tex[t+3]<128) continue;
          depth[index]=z;
          data[index*4]=tex[t]*light;
          data[index*4+1]=tex[t+1]*light;
          data[index*4+2]=tex[t+2]*light;
        }
      }
    }
    ctx.putImageData(frame,0,0);
    canvas.setAttribute('aria-valuenow',String(Math.round(angle)%360));
  }

  function update(delta=0) {
    angle=(angle+delta+360)%360;
    if (!pending) pending=requestAnimationFrame(draw);
  }
  function controls() {
    const layers = [...document.querySelectorAll('[data-layer]')];
    const status = get('scene-status'), hex = get('hex');
    for (const button of layers) button.onclick = () => {
      selected = button.dataset.layer;
      for (const b of layers) b.setAttribute('aria-pressed',String(button===b));
      status.textContent = {all:'Vanilla dan Addon berada di posisi aslinya.',
        Vanilla:'Blok bawaan Minecraft · textvanilla.png',
        Addon:'Furnitur dari Add-on · textaddon.png'}[selected];
      update();
    };
    const swatches = palettes.map(([color,name]) => {
      const button=document.createElement('button');
      button.setAttribute('aria-label',name+' #'+color);
      button.title=name+' #'+color;
      button.style.setProperty('--color','#'+color);
      button.onclick=()=>choose(color);
      get('palette').append(button);
      return button;
    });
    function choose(color) {
      bg=color;
      hex.value=bg;
      hex.removeAttribute('aria-invalid');
      swatches.forEach((button,i)=>button.setAttribute('aria-pressed',String(bg===palettes[i][0])));
      status.textContent='Latar #'+bg+' akan disertakan di PNG.';
      update();
    }
    swatches.forEach((button,i)=>button.setAttribute('aria-pressed',String(bg===palettes[i][0])));
    hex.oninput=()=>{
      const value=hex.value.trim().replace(/^#/,'').toUpperCase();
      if (/^[0-9A-F]{6}$/.test(value)) choose(value);
      else {
        hex.setAttribute('aria-invalid','true');
        status.textContent='Masukkan enam digit HEX, misalnya A7D9FA.';
      }
    };
    hex.onblur=()=>{ if (hex.value!==bg) choose(bg); };
    hex.onkeydown=e=>{ if (e.key==='Enter' || e.key==='Escape') hex.blur(); };
    let start, pointer;
    canvas.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0) return;
      start=e.clientX;
      pointer=e.pointerId;
      canvas.setPointerCapture(pointer);
    };
    canvas.onpointermove=e=>{
      if (pointer!==e.pointerId) return;
      dragging=true;
      update((start-e.clientX)*220/canvas.clientWidth);
      start=e.clientX;
    };
    canvas.onlostpointercapture=()=>{
      pointer=undefined;
      if (dragging) { dragging=false; update(); }
    };
    canvas.onkeydown=e=>{
      const turn={ArrowLeft:-10,ArrowRight:10,ArrowUp:10,ArrowDown:-10,Home:-angle,End:359-angle}[e.key];
      if(turn!==undefined){ e.preventDefault(); update(turn); }
    };
    get('png').onclick=()=>{
      if (pending || dragging) { dragging=false; cancelAnimationFrame(pending); draw(); }
      canvas.toBlob(blob=>{
        if (!blob) { status.textContent='Gambar gagal dibuat. Coba lagi.'; return; }
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);
        link.download='VoxelBridge-'+(selected==='all'?'Furnitur':selected)+'.png';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        status.textContent='PNG 1080 × 600 siap disimpan.';
      },'image/png');
    };
  }
  async function init(){
    parse();
    [textures.Vanilla,textures.Addon]=await Promise.all(['Vanilla','Addon'].map(loadAtlas));
    draw();
    controls();
    canvas.hidden=false;
    document.querySelector('.viewer-tools').hidden=false;
    get('furniture-still').hidden=true;
    get('still-caption').hidden=true;
  }
  // Keep the actual app render and the OBJ download usable if canvas decoding fails.
  const start=()=>init().catch(()=>{ get('furniture-still').hidden=false; });
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      if (!entries.some(e=>e.isIntersecting)) return;
      observer.disconnect();
      start();
    },{rootMargin:'400px'});
    observer.observe(get('addon'));
  } else start();
})();
