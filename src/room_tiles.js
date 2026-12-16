/* Tile art uses the collision grid in map.js. Static layers are cached per room. */
(function(){
'use strict';
const ROOT='assets/tiles/uit/';
const FILES={SCHOOL:'night-school',CAMPUS:'night-campus',FITTINGS:'night-fixtures',MATERIALS:'night-materials'};
const THEMES={
 A:{floor:0,wall:12,door:4,lamp:12,accent:'#ffb35c'},
 B:{floor:1,wall:13,door:5,lamp:13,accent:'#a1d4f4'},
 C:{floor:2,wall:2,door:6,lamp:9,accent:'#56eaff'},
 D:{floor:3,wall:12,door:5,lamp:13,accent:'#ffd590'},
 E:{floor:4,wall:14,door:6,lamp:2,accent:'#85d8fa'},
 LIB:{floor:5,wall:12,door:4,lamp:12,accent:'#ffc060'},
 CANTEEN:{floor:6,wall:13,door:5,lamp:12,accent:'#ffd78e'},
 PARK:{floor:7,wall:14,door:7,lamp:14,accent:'#ffb453'},
 FIELD:{floor:8,wall:15,door:7,lamp:14,accent:'#c5faff'},
 E_ROOFTOP:{floor:9,wall:2,lamp:14,accent:'#afa9ff'}
};
const atlases={}, layers=new Map();
let renderedFrames=0,lastRoom=null;
function atlas(id){
 if(atlases[id])return atlases[id];
 const a=atlases[id]={image:new Image(),ready:false,error:false,rects:[]};
 a.image.onload=()=>{
  const meta=window.UIT_TILE_ATLASES&&window.UIT_TILE_ATLASES.areas[id];
  const columns=meta?.columns||4,rows=meta?.rows||4;
  const cw=a.image.naturalWidth/columns,ch=a.image.naturalHeight/rows;
  // Build-time bounds avoid pixel readback, including on file:// pages.
  a.rects=meta?meta.sprites:Array.from({length:columns*rows},(_,n)=>({x:(n%columns)*cw,y:Math.floor(n/columns)*ch,w:cw,h:ch}));
  a.ready=true;window.dispatchEvent(new Event("room-visual-ready"));
 };
 a.image.onerror=()=>{a.error=true;};
 a.image.src=ROOT+(window.UIT_TILE_ATLASES?.areas[id]?.file||FILES[id]+'.png');
 return a;
}
function sprite(ctx,id,n,x,y,w,h,turn){
 const a=atlas(id);if(!a.ready)return false;
 const r=a.rects[n];if(!r)return false;
 const angle=turn||0,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
 const scale=Math.min(w/(r.w*c+r.h*s),h/(r.w*s+r.h*c)),dw=r.w*scale,dh=r.h*scale;
 ctx.save();
 ctx.translate(x+w/2,y+h/2);
 if(turn)ctx.rotate(turn);
 ctx.drawImage(a.image,r.x,r.y,r.w,r.h,-dw/2,-dh/2,dw,dh);
 ctx.restore();return true;
}
function cell(m,x,y){return m.tiles[y]&&m.tiles[y][x];}
const FACINGS={south:0,west:1,north:2,east:3};
function rotation(facing,source='south'){return ((FACINGS[facing]-FACINGS[source]+4)%4)*Math.PI/2;}
function decorAt(m,id,x,y){
 const zone=m.decor?.find(z=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h);
 const sprites=zone?.sprites||[0];
 const n=sprites[zone?((x-zone.x)+(y-zone.y))%sprites.length:(x+y)%sprites.length];
 const facing=zone?.facing||'south',source=zone?.sourceFacing||'south';
 return {atlas:zone?.atlas||id,sprite:n,facing,turn:rotation(facing,source)};
}
function doorFacing(m,x,y){
 if(x===0)return 'east';
 if(x===m.cols-1)return 'west';
 if(y===m.rows-1)return 'north';
 return 'south';
}
// All drawing below uses tile units, including fractional sizes on mobile zoom.
function material(ctx,n,x,y,w=1,h=1){
 const a=atlas('MATERIALS'),r=a.rects[n];
 ctx.drawImage(a.image,r.x,r.y,r.w,r.h,x,y,w,h);
}
function box(ctx,color,x,y,w,h){
 ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
}
function glow(ctx,x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 ctx.save();ctx.globalCompositeOperation='screen';
 box(ctx,g,x-r,y-r,2*r,2*r);ctx.restore();
}
function floor(ctx,m,id,theme){
 const w=m.cols,h=m.rows;
 box(ctx,'#1a202b',0,0,w,h);
 // Larger patches keep grass, worn concrete and parquet from repeating every step.
 const step={B:3,C:2,E:3,CANTEEN:4,PARK:3,FIELD:2,E_ROOFTOP:3}[id]||2;
 for(let y=1;y<h-1;y+=step)for(let x=1;x<w-1;x+=step){
  ctx.save();
  ctx.translate(x+step/2,y+step/2);
  if(['PARK','FIELD','E_ROOFTOP','E'].includes(id))ctx.rotate(((x*7+y*13)%4)*Math.PI/2);
  material(ctx,theme.floor,-step/2,-step/2,step+.008,step+.008);
  ctx.restore();
 }
 box(ctx,id==='CANTEEN'?'#131b2d6b':'#09172935',1,1,w-2,h-2);
 if(id==='A'||id==='LIB'){
  const top=id==='A'?4:1,red=id==='A';
  for(let y=top;y<h-1;y+=2)material(ctx,red?10:0,9,y,2,2);
  for(const x of [9,10.9]){
   box(ctx,'#c59953',x,top,.1,h-top-1);
   box(ctx,'#f4cb8955',x+.15*(x===9?1:-1),top,.036,h-top-1);
  }
 }else if(id==='C'){
  for(const x of [2,6,12,15])for(const y of [4,7]){
   const side=x<10?1:-1,end=x+(x<10?3:0);
   ctx.lineWidth=.045;
   for(let i=0;i<3;i++){
    const line=y+.23+i*.19;
    ctx.strokeStyle=theme.accent+'88';
    ctx.beginPath();ctx.moveTo(end,line);ctx.lineTo(end+side*.36,line);
    ctx.lineTo(end+side*.75,line+(y===4?.39:-.39));ctx.stroke();
   }
  }
  for(const x of [5.84,8.1,11.84,14.1])for(const y of [2,7]){
   box(ctx,'#42efef80',x,y,.055,3);
   glow(ctx,x,y+1.5,1.8,'#00bdff37');
  }
 }else if(id==='FIELD'){
  for(let x=2;x<=16;x+=4)box(ctx,'#7fcaa625',x,1.5,2,9);
  ctx.strokeStyle='#d8f5dac4';ctx.lineWidth=.055;
  ctx.strokeRect(2,1.5,16,9);
  ctx.beginPath();ctx.moveTo(10,1.5);ctx.lineTo(10,10.5);ctx.stroke();
  ctx.beginPath();ctx.arc(10,6,1.62,0,Math.PI*2);ctx.stroke();
  for(const x of [2,18]){
   const s=x===2?1:-1;
   ctx.strokeRect(x,3.4,s*2.7,5.2);ctx.strokeRect(x,4.68,s*1.1,2.64);
   ctx.beginPath();ctx.arc(x+s*1.95,6,.09,0,Math.PI*2);ctx.fillStyle='#e3fff4';ctx.fill();
   ctx.strokeRect(x,5,-s*.6,2);
   for(let y=5.1;y<7;y+=.16)box(ctx,'#cbefef66',x,y,-s*.6,.027);
  }
 }else if(id==='PARK'){
  for(const [y,end] of [[3,16],[6,13]]){
   box(ctx,'#e9c77aab',2,y, end-2,.065);
   for(let x=2;x<=end;x++)box(ctx,'#e9c77aab',x,y,.05,1.15);
  }
  for(let x=1.5;x<18;x+=1.55)box(ctx,'#efcf80a6',x,8.76,.93,.065);
 }else if(id==='E_ROOFTOP'){
  ctx.save();ctx.translate(8,4.6);
  ctx.strokeStyle='#b4a0fa96';ctx.lineWidth=.045;
  for(const r of [1.4,1.54]){
   ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
  }
  for(let i=0;i<8;i++){ctx.rotate(Math.PI/4);ctx.strokeRect(-.09,1.34,.18,.26);}
  ctx.rotate(Math.PI/4);ctx.strokeRect(-.95,-.95,1.9,1.9);ctx.strokeRect(-.47,-.47,.94,.94);
  ctx.restore();
  glow(ctx,8,4.6,3.7,'#7b47ff52');
 }else if(id==='E'){
  for(const x of [8.15,11.8]){
   box(ctx,'#90badf7a',x,1,.04,8);
   box(ctx,'#90badf52',x+.11,1,.02,8);
  }
  for(const x of [9,11])glow(ctx,x,8.8,1.42,x===9?'#94d4ff30':'#f1364833');
 }else if(id==='B'){
  ctx.strokeStyle='#bdddf942';ctx.lineWidth=.055;
  ctx.strokeRect(1.45,4.3,w-2.9,4.25);
  ctx.strokeRect(1.58,4.43,w-3.16,3.99);
  ctx.fillStyle='#bbdff347';ctx.textAlign='center';ctx.font='bold .74px monospace';
  ctx.fillText('◆  B  ◆',10,6.64);
 }
 // Soft contact shadows under the four wall edges.
 for(const [x,y,dx,dy] of [[1,1,1,0],[w-1,1,-1,0],[1,1,0,1],[1,h-1,0,-1]]){
  const g=ctx.createLinearGradient(x,y,x+dx*1.45,y+dy*1.45);
  g.addColorStop(0,'#020517ab');g.addColorStop(1,'#02051700');box(ctx,g,1,1,w-2,h-2);
 }
}
function wall(ctx,m,id,theme,x,y,lights){
 const edge=x===0||x===m.cols-1;
 material(ctx,theme.wall,x,y);
 box(ctx,'#070c1870',x,y,1,1);
 const side=x===0?x+.89:x,cap=y===0?.89:y;
 if(edge){
  box(ctx,'#030812bb',side,y,.11,1);
  box(ctx,theme.accent+'83',side+.03,y,.026,1);
 }else{
  box(ctx,'#030812bb',x,cap,1,.11);
  box(ctx,theme.accent+'83',x,cap+.03,1,.026);
 }
 const planter=(x===0||x===m.cols-1)&&(y===1||y===m.rows-2);
 const topLight=y===0&&x>=3&&(x-3)%5===0;
 const sideLight=edge&&(y===3||y===m.rows-4);
 if(planter&&!['C','E_ROOFTOP'].includes(id)){
  sprite(ctx,'FITTINGS',15,x+.03,y+.06,.94,.88);
 }else if(topLight||sideLight){
  const n=sideLight&&theme.lamp===13?12:theme.lamp;
  sprite(ctx,'FITTINGS',n,x+.07,y+.04,.86,.86);
  lights.push([x+.5,y+.46,1.22,theme.accent+'60']);
 }else if(id==='E_ROOFTOP'&&planter){
  sprite(ctx,'CAMPUS',11,x+.05,y+.05,.9,.9);
 }else if(!edge&&y===0&&(x===2||x===m.cols-3)&&!['FIELD','PARK','E_ROOFTOP'].includes(id)){
  sprite(ctx,'FITTINGS',13,x+.08,y+.04,.84,.87);
 }
}
function stage(ctx,m,x,y){
 material(ctx,11,x,y);
 if(cell(m,x,y+1)!==8){
  box(ctx,'#170b13',x,y+.8,1,.2);
  box(ctx,'#c49750',x,y+.79,1,.048);
  box(ctx,'#ffdc8e',x+.43,y+.87,.14,.06);
  glow(ctx,x+.5,y+.88,.52,'#ff971449');
 }
 if(y===1)material(ctx,10,x,y,1,.78);
 if(y===2&&(x===4||x===15))sprite(ctx,'SCHOOL',1,x,y,1,1);
 if(y===2&&x===10)sprite(ctx,'SCHOOL',2,9.5,y,1,1);
 if(y===1&&(x===3||x===16))sprite(ctx,'SCHOOL',3,x,y,.85,.85);
}
function build(m,id,tp,dpr){
 const theme=THEMES[id],c=document.createElement('canvas');
 c.width=Math.round(m.cols*tp*dpr);c.height=Math.round(m.rows*tp*dpr);
 const ctx=c.getContext('2d');
 ctx.scale(c.width/m.cols,c.height/m.rows);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 floor(ctx,m,id,theme);
 const lights=[];
 for(let y=0;y<m.rows;y++)for(let x=0;x<m.cols;x++){
  const v=cell(m,x,y);
  if(v===1){wall(ctx,m,id,theme,x,y,lights);continue;}
  if(v===10){
   box(ctx,'#0c121a',x,y,1,1);
   sprite(ctx,'FITTINGS',theme.door,x,y,1,1,rotation(doorFacing(m,x,y)));
   lights.push([x+.5,y+.5,1.55,'#58e6af36']);
   continue;
  }
  if(v===8){
   if(m.fixtures?.some(f=>x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h))continue;
   if(id==='A'&&y<=3){stage(ctx,m,x,y);continue;}
   const d=decorAt(m,id,x,y);
   ctx.beginPath();ctx.ellipse(x+.52,y+.8,.47,.21,0,0,Math.PI*2);
   ctx.fillStyle='#05061195';ctx.fill();
   sprite(ctx,d.atlas,d.sprite,x+.015,y+.005,.97,.975,d.turn);
   if(id==='LIB'&&d.sprite===1)lights.push([x+.5,y+.31,1.13,'#ff96005e']);
   if(id==='E_ROOFTOP'&&d.sprite===14)lights.push([x+.79,y+.12,.67,'#ff321c73']);
  }else if([3,5,6,7].includes(v)){
   const n=v===3?(id==='C'?9:8):v===6?11:10;
   glow(ctx,x+.5,y+.5,1.25,v===7?'#43bcff74':'#ffbd615d');
   if(v===5)sprite(ctx,'SCHOOL',7,x,y,1,1);
   else if(id==='LIB')sprite(ctx,'CAMPUS',3,x,y,1,1);
   else sprite(ctx,'FITTINGS',n,x,y,1,1);
  }
 }
 for(const f of m.fixtures||[]){
  sprite(ctx,'FITTINGS',f.sprite,f.x,f.y,f.w,f.h);
  if(f.sprite===1)glow(ctx,f.x+1,f.y+.16,1.7,'#ff21366b');
 }
 if(id==='A'){
  box(ctx,'#251423',6,1.03,8,.75);box(ctx,'#b88648',6.04,1.07,7.92,.67);
  box(ctx,'#172331',6.09,1.12,7.82,.57);
  ctx.fillStyle='#f5ce89';ctx.font='bold .31px Georgia, serif';ctx.textAlign='center';
  ctx.fillText('◆   U I T   ◆',10,1.52);
  glow(ctx,10,2.4,2.6,'#ffab354d');
 }
 // Paint glows last so the next wall or shelf cannot cut off a halo.
 for(const light of lights)glow(ctx,...light);
 return c;
}
const preload=()=>Object.keys(FILES).forEach(atlas);
function draw(ctx,m,id,tp,ox,oy){
 if(!THEMES[id]||!Object.keys(FILES).every(k=>atlas(k).ready))return false;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 let layer=layers.get(id);
 if(!layer||layer.tp!==tp||layer.map!==m||layer.dpr!==dpr){
  layer={tp,dpr,map:m,canvas:build(m,id,tp,dpr)};layers.set(id,layer);
 }
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(layer.canvas,ox,oy,m.cols*tp,m.rows*tp);ctx.restore();
 renderedFrames++;lastRoom=id;return true;
}
window.RoomTiles={draw,sprite,decorAt,doorFacing,preload,
 status:()=>({renderedFrames,lastRoom,atlases:Object.fromEntries(Object.entries(atlases).map(([k,a])=>[k,{ready:a.ready,error:a.error,width:a.image.naturalWidth,height:a.image.naturalHeight,tiles:a.rects.length}]))})
};
preload();
})();
