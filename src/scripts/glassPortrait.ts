// Bake the lenses once so the existing scroll animation only moves twelve strips.
export async function glassPortrait(figure: HTMLElement) {
  const photo = new Image();
  photo.src = figure.dataset.photo!;
  await photo.decode();
  const columns = 48, rows = 64, pitch = 24;
  const canvas = document.createElement('canvas');
  canvas.width = columns * pitch;
  canvas.height = rows * pitch;
  const ctx = canvas.getContext('2d')!;
  const unit = Math.min(photo.width / columns, photo.height / rows);
  const left = (photo.width - columns * unit) / 2;
  const top = (photo.height - rows * unit) * .35;
  // Sample coarse tones only for the masked tiles.
  const coarse = document.createElement('canvas');
  coarse.width = 6;
  coarse.height = 8;
  const sample = coarse.getContext('2d')!;
  sample.imageSmoothingQuality = 'high';
  sample.drawImage(photo,left,top,unit*columns,unit*rows,0,0,6,8);
  const tones = sample.getImageData(0,0,6,8).data;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      // Follow the forehead, sunglasses and tapering jaw in the fixed 48×64 crop.
      const masked = y >= 15 && y <= 32 &&
        x >= (y < 19 ? 24 : y < 27 ? 22 : 23 + Math.floor((y-27)/2)) &&
        x <= (y < 18 ? 36 : y < 23 ? 37 : 36 - Math.floor((y-23)/4));
      if (!masked) {
        ctx.drawImage(photo,left+(x+.22)*unit,top+(y+.22)*unit,
          unit*.56,unit*.56,x*pitch,y*pitch,pitch,pitch);
        continue;
      }
      const band = Math.floor(y/2);
      const block = Math.floor((x+band%3)/3);
      const source = (block*17+band*5)%48;
      const k = source*4;
      const tone = .3*tones[k]+.59*tones[k+1]+.11*tones[k+2];
      const value = Math.round(tone/36)*36+9*Math.sin(x*1.7+y*2.1);
      ctx.fillStyle = 'rgb('+value+' '+value+' '+value+')';
      ctx.fillRect(x*pitch,y*pitch,pitch,pitch);
    }
  }
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
  const data = pixels.data;
  for (let y=0; y<canvas.height; y++) {
    for (let x=0; x<canvas.width; x++) {
      const i = 4*(y*canvas.width+x);
      const u = x%pitch, v = y%pitch;
      const edge = Math.min(u,v,23-u,23-v);
      if (!edge || (Math.min(u,23-u)+Math.min(v,23-v)<4)) {
        data[i+3]=72;
        continue;
      }
      const l = Math.min(1,Math.max(0,(data[i]*.3+data[i+1]*.59+data[i+2]*.11-16)/210));
      const bevel = edge<=2 ? (v===edge || u===edge ? 1 : -.55) : 0;
      const glint = Math.exp(-Math.abs(v+.38*u-8)*.43);
      const reflection = (12+62*l)*Math.max(0,bevel)+(7+24*l)*glint;
      const shade = 1+.58*Math.min(0,bevel);
      data[i]=(9+245*l)*shade+reflection;
      data[i+1]=(4+49*l+63*l**5)*shade+reflection*.84;
      data[i+2]=(7+32*l+55*l**5)*shade+reflection*.78;
      data[i+3]=232;
    }
  }
  ctx.putImageData(pixels,0,0);
  canvas.toBlob(blob=>{
    if (!blob) return;
    const url=URL.createObjectURL(blob);
    figure.querySelectorAll('i').forEach(strip=>strip.style.backgroundImage='url('+url+')');
    figure.classList.add('glazed');
  });
}
