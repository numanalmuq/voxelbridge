'use strict';
(() => {
  const id = key => document.getElementById(key);
  const grid = id('grid');
  const original = '00000000'+'00022000'+'00222200'+'30111103'+'31122113'+'11111111';
  const names = ['kosong','batu','papan','barrier'];
  const colors = [[],[141,163,182],[213,153,83],[227,89,91]];
  const undo = [], redo = [];
  let map = [...original].map(Number), placing = false;
  const cells = map.map((_,i) => {
    const btn = document.createElement('button');
    btn.onclick = () => {
      if (placing && map[i]) return say('Kotak ini sudah terisi.');
      if (!placing && !map[i]) return say('Kotak ini kosong.');
      const edited = map.slice();
      edited[i] = placing ? 2 : 0;
      change(edited, placing ? 'Blok papan dipasang.' : 'Satu blok '+names[map[i]]+' dihapus.');
    };
    grid.append(btn);
    return btn;
  });
  function say(msg) { id('msg').textContent = msg; }
  function change(next, message) {
    undo.push(map);
    if (undo.length>150) undo.shift();
    redo.length = 0;
    map = next;
    refresh(message);
  }
  function refresh(message) {
    cells.forEach((btn,i) => {
      btn.dataset.t=map[i];
      btn.setAttribute('aria-label', names[map[i]]+', kolom '+(i%8+1)+', baris '+(1+Math.floor(i/8)));
    });
    id('undo').disabled = !undo.length;
    id('redo').disabled = !redo.length;
    id('nobar').disabled = !map.includes(3);
    if (message) say(message);
    draw();
  }
  ['del','put'].forEach((key,i) => {
    id(key).onclick = () => {
      placing = i===1;
      id('put').setAttribute('aria-pressed',String(placing));
      id('del').setAttribute('aria-pressed',String(!placing));
      say(placing ? 'Ketuk kotak kosong untuk memasang papan.' : 'Ketuk blok untuk menghapusnya.');
    };
  });
  id('undo').onclick = () => {
    if (!undo.length) return;
    redo.push(map);
    map = undo.pop();
    refresh('Perubahan diurungkan.');
  };
  id('redo').onclick = () => {
    if (!redo.length) return;
    undo.push(map);
    map = redo.pop();
    refresh('Perubahan diulangi.');
  };
  id('nobar').onclick = () => {
    if (map.includes(3)) change(map.map(t=>t===3?0:t), 'Semua barrier dihapus.');
  };

  // Each face provides the outward normal, light level and four corner offsets.
  const faces = [
    [[0,0,1],1,'001 101 111 011'], [[0,0,-1],.8,'000 010 110 100'],
    [[1,0,0],.73,'100 110 111 101'], [[-1,0,0],.78,'000 001 011 010'],
    [[0,1,0],1.22,'010 011 111 110'], [[0,-1,0],.55,'000 100 101 001']
  ];
  function quads() {
    const result=[];
    map.forEach((t,i) => {
      if (!t) return;
      const x=i%8,y=5-Math.floor(i/8);
      for (const [normal,light,coords] of faces) {
        const col=x+normal[0], row=y+normal[1];
        if (!normal[2] && col>=0 && col<8 && row>=0 && row<6 && map[(5-row)*8+col]) continue;
        const points=coords.split(' ').map(k => [x+Number(k[0]),y+Number(k[1]),Number(k[2])]);
        result.push({t,normal,light,points});
      }
    });
    return result;
  }
  const cv=id('v3d'),ctx=cv.getContext('2d');
  let yaw=-.6,pitch=.45,last;
  function rotate([x,y,z]) {
    const u=x*Math.cos(yaw)+z*Math.sin(yaw),w=z*Math.cos(yaw)-x*Math.sin(yaw);
    return [u,y*Math.cos(pitch)-w*Math.sin(pitch),y*Math.sin(pitch)+w*Math.cos(pitch)];
  }
  function draw() {
    ctx.clearRect(0,0,640,440);
    const visible=quads().filter(q=>rotate(q.normal)[2]>0).map(q => {
      const points=q.points.map(([x,y,z])=>rotate([x-4,y-3,z-.5]));
      return {q,points,depth:points.reduce((sum,p)=>sum+p[2],0)};
    });
    for (const {q,points} of visible.sort((a,b)=>a.depth-b.depth)) {
      ctx.fillStyle='rgb('+colors[q.t].map(v=>Math.floor(v*q.light)).join(',')+')';
      ctx.strokeStyle='#152436';
      ctx.lineWidth=1.5;
      ctx.beginPath();
      points.forEach(([x,y])=>ctx.lineTo(320+x*43,220-y*43));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  cv.onpointerdown = e => { last=e; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => {
    if (!last || last.pointerId!==e.pointerId) return;
    yaw+=(e.clientX-last.clientX)*.012;
    pitch=Math.max(-1.2,Math.min(1.2,pitch+(e.clientY-last.clientY)*.012));
    last=e;
    draw();
  };
  cv.onlostpointercapture = () => { last=null; };
  cv.onkeydown = e => {
    const d={ArrowLeft:-.2,ArrowRight:.2}[e.key];
    if (d) { e.preventDefault(); yaw+=d; draw(); }
  };
  id('obj').onclick = () => {
    const model=quads();
    if (!model.length) return say('Tambahkan blok sebelum mengekspor.');
    const vertices=model.flatMap(f=>f.points.map(v=>'v '+v.join(' ')));
    const polygons=model.map((_,i)=>'f '+[1,2,3,4].map(k=>i*4+k).join(' '));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([vertices.concat(polygons).join('\n')],{type:'text/plain'}));
    link.download='build-ku.obj';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    say('File build-ku.obj dibuat dari blok yang terlihat.');
  };
  refresh();
})();
