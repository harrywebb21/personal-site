import * as THREE from 'three';

// Bake the skyline once. Alpha is solid iron, red marks rust and green marks
// furnace windows that the landscape shader can light independently.
export function makeFoundry() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(0, canvas.height);
  ctx.scale(1, -1);
  let seed = 17421;
  const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  const rect = (x: number, y: number, w: number, h: number, c = '#400000') => {
    ctx.fillStyle = c; ctx.fillRect(x, y, w, h);
  };
  const line = (x: number, y: number, a: number, b: number, width = 1) => {
    ctx.strokeStyle = '#390000'; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(a,b); ctx.stroke();
  };
  for (let x = 0; x < canvas.width; x += 36 + rand()*40) {
    const h = 15 + rand()*30;
    rect(x, 0, 34, h);
    for (let i = 0; i < 6; i++) rect(x+3+i*5, h-9, 2, 4, rand()>.65?'#70be00':'#200000');
    if (rand()>.58) {
      const tall = h+24+rand()*65;
      rect(x+4,h,5,tall-h); rect(x+3,tall,7,2);
      line(x+20,h,x+10,tall-3);
    }
  }
  for (const x of [90, 480, 1290, 1680]) {
    const h = 120+rand()*125;
    // Tapered open steel pylons with service decks and suspended wires.
    for (let j = 0; j < 8; j++) {
      const y = j*h/8, top = (j+1)*h/8, w = 23-j*1.95, v = w-1.95;
      for (const side of [-1,1]) {
        line(x+side*w,y,x+side*v,top,3);
        line(x+side*w,y,x-side*v,top,1.5);
      }
      rect(x-w-3,y,2*w+6,3);
    }
    rect(x-6,h,12,13); rect(x-2,h+13,3,22);
    ctx.strokeStyle='#320000'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(x,h-9); ctx.quadraticCurveTo(x+50,h*.36,x+110,h*.6); ctx.stroke();
    rect(x+108,0,4,h*.6);
    // Cylindrical furnace, exhaust ducting, bands and inspection slits.
    const bx=x+30;
    rect(bx,0,48,h*.43);
    for(let j=1;j<8;j++) rect(bx-2,j*h*.05,52,2,'#780000');
    for(let j=0;j<7;j++) rect(bx+5+j*5,h*.28,2,9,'#74e500');
    rect(bx+8,h*.43,32,7); rect(bx+14,h*.43+7,12,28);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}
