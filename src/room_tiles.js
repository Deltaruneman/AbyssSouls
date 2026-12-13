/* Generated UIT atlases are visual skins; src/map.js remains the collision authority. */
(function(){
'use strict';
const ROOT='assets/tiles/uit/';
const FILES={A:'a-auditorium',B:'b-classrooms',C:'c-tech-lab',D:'d-study-room',E:'e-elevators',LIB:'lib-library',CANTEEN:'canteen',PARK:'parking',FIELD:'sports-field',E_ROOFTOP:'e-rooftop',TERRAIN:'terrain',SEATING:'seating-north'};
const THEMES={
 A:{floor:0,decor:[0,1,2],door:10,event:12,accent:'#d59a50'},
 B:{floor:1,decor:[0,2,0],door:4,event:9,accent:'#b0b7b5'},
 C:{floor:2,decor:[0,2,3,4],door:7,event:10,accent:'#6aafc2'},
 D:{floor:1,decor:[0,2,3],door:6,event:10,accent:'#c0a16c'},
 E:{floor:0,decor:[4,5,6],door:8,event:10,accent:'#8ba3b8'},
 LIB:{floor:3,decor:[0,1,2],door:7,event:9,accent:'#d4ab68'},
 CANTEEN:{floor:1,decor:[0,1,2],door:8,event:7,accent:'#d6b775'},
 PARK:{floor:5,decor:[0,1,2,3,4,5],door:8,event:11,accent:'#b5b591'},
 FIELD:{floor:4,decor:[3,4,6],door:8,event:11,accent:'#99bca9'},
 E_ROOFTOP:{floor:7,decor:[0,1,2,4],door:8,event:11,accent:'#9ab1c0'}
};
const atlases={}, layers=new Map();
let renderedFrames=0,lastRoom=null;
function atlas(id){
 if(atlases[id])return atlases[id];
 const a=atlases[id]={image:new Image(),ready:false,error:false,rects:[]};
 a.image.onload=()=>{
  const meta=window.UIT_TILE_ATLASES&&window.UIT_TILE_ATLASES.areas[id];
  const columns=meta?.columns||(id==='SEATING'?2:4),rows=meta?.rows||(id==='SEATING'?1:4);
  const cw=a.image.naturalWidth/columns,ch=a.image.naturalHeight/rows;
  // Build-time bounds avoid pixel readback, including on file:// pages.
  a.rects=meta?meta.sprites:Array.from({length:columns*rows},(_,n)=>({x:(n%columns)*cw,y:Math.floor(n/columns)*ch,w:cw,h:ch}));
  a.ready=true;window.dispatchEvent(new Event("room-visual-ready"));
 };
 a.image.onerror=()=>{a.error=true;};
 a.image.src=ROOT+FILES[id]+'.png';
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
function floor(ctx,index,x,y,tp){
 const a=atlas('TERRAIN'),cw=a.image.naturalWidth/4,ch=a.image.naturalHeight/4;
 // Central material sample excludes the transparent gutters of every generated swatch.
 const sx=(index%4)*cw+cw*.23,sy=Math.floor(index/4)*ch+ch*.23;
 ctx.drawImage(a.image,sx,sy,cw*.54,ch*.54,x,y,tp,tp);
}
function cell(m,x,y){return m.tiles[y]&&m.tiles[y][x];}
const FACINGS={south:0,west:1,north:2,east:3};
function rotation(facing,source='south'){return ((FACINGS[facing]-FACINGS[source]+4)%4)*Math.PI/2;}
function decorAt(m,id,x,y){
 const zone=m.decor?.find(z=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h);
 const sprites=zone?.sprites||THEMES[id]?.decor||[0];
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
function wall(ctx,m,x,y,tp,outdoor){
 const px=x*tp,py=y*tp;
 ctx.fillStyle=outdoor?'#303b39':'#363c40';ctx.fillRect(px,py,tp,tp);
 const horizontal=y===0||y===m.rows-1;
 ctx.fillStyle=outdoor?'#667069':'#747c7e';
 if(horizontal)ctx.fillRect(px,py,tp,tp*.32);
 else ctx.fillRect(px+(x===m.cols-1?tp*.68:0),py,tp*.32,tp);
 ctx.fillStyle='rgba(211,216,210,.20)';
 if(horizontal)ctx.fillRect(px,py,tp,Math.max(1,tp*.035));
 else ctx.fillRect(px+(x===m.cols-1?tp*.68:tp*.29),py,Math.max(1,tp*.035),tp);
 ctx.fillStyle='rgba(0,0,0,.25)';
 if(cell(m,x,y+1)!==1)ctx.fillRect(px,py+tp*.9,tp,tp*.10);
 if(cell(m,x-1,y)!==1)ctx.fillRect(px,py,tp*.07,tp);
 if(cell(m,x+1,y)!==1)ctx.fillRect(px+tp*.93,py,tp*.07,tp);
}
function build(m,id,tp,dpr){
 const theme=THEMES[id],c=document.createElement('canvas');c.width=Math.round(m.cols*tp*dpr);c.height=Math.round(m.rows*tp*dpr);
 const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.scale(dpr,dpr);
 const width=m.cols*tp,height=m.rows*tp;
 ctx.fillStyle='#44494a';ctx.fillRect(0,0,width,height);
 for(let y=0;y<m.rows;y++)for(let x=0;x<m.cols;x++)floor(ctx,theme.floor,x*tp,y*tp,tp);
 // Gentle wear is deterministic and never adds an invisible gameplay obstacle.
 for(let y=1;y<m.rows-1;y++)for(let x=1;x<m.cols-1;x++){
  if(cell(m,x,y)===1)continue;
  if((x*13+y*7)%11===0){ctx.fillStyle='rgba(12,17,20,.07)';ctx.fillRect(x*tp,y*tp,tp,tp);}
 }
 if(id==='FIELD'){
  ctx.strokeStyle='rgba(214,223,202,.48)';ctx.lineWidth=Math.max(1,tp*.04);
  ctx.strokeRect(tp*2,tp*1.5,tp*(m.cols-4),tp*(m.rows-3));
  ctx.beginPath();ctx.moveTo(tp*m.cols/2,tp*1.5);ctx.lineTo(tp*m.cols/2,tp*(m.rows-1.5));ctx.stroke();
  ctx.beginPath();ctx.arc(tp*m.cols/2,tp*m.rows/2,tp*1.5,0,Math.PI*2);ctx.stroke();
 }
 if(id==='PARK'){
  ctx.strokeStyle='rgba(224,210,153,.30)';ctx.lineWidth=Math.max(1,tp*.035);
  for(let x=2;x<m.cols-2;x++){ctx.beginPath();ctx.moveTo(x*tp,tp*3);ctx.lineTo(x*tp,tp*4);ctx.stroke();ctx.beginPath();ctx.moveTo(x*tp,tp*6);ctx.lineTo(x*tp,tp*7);ctx.stroke();}
 }
 const outdoor=['PARK','FIELD','E_ROOFTOP'].includes(id);
 for(let y=0;y<m.rows;y++)for(let x=0;x<m.cols;x++){
  const v=cell(m,x,y),px=x*tp,py=y*tp;
  if(v===1){wall(ctx,m,x,y,tp,outdoor);continue;}
  if(v===8){
   if(m.fixtures?.some(f=>x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h))continue;
   // Every large furniture silhouette remains within its original solid cell.
   if(id==='A'&&y<=3){
    floor(ctx,3,px,py,tp);
    if(cell(m,x,y+1)!==8){ctx.fillStyle='rgba(0,0,0,.48)';ctx.fillRect(px,py+tp*.82,tp,tp*.18);}
    if(x===10&&y===2)sprite(ctx,'A',7,px,py,tp,tp);
   }else{
    ctx.fillStyle='rgba(8,11,14,.23)';ctx.fillRect(px+tp*.04,py+tp*.10,tp*.92,tp*.86);
    const decor=decorAt(m,id,x,y);
    sprite(ctx,decor.atlas,decor.sprite,px+tp*.04,py+tp*.02,tp*.92,tp*.94,decor.turn);
   }
  }else if(v===10){
   const facing=doorFacing(m,x,y),turn=rotation(facing);
   sprite(ctx,id,theme.door,px,py,tp,tp,turn);
   ctx.fillStyle='rgba(232,185,103,.9)';
   if(x===0||x===m.cols-1)ctx.fillRect(px+tp*.44,py+tp*.15,tp*.08,tp*.7);
   else ctx.fillRect(px+tp*.15,py+tp*(facing==='north'?.15:.79),tp*.7,tp*.06);
  }else if(v===3){sprite(ctx,id,theme.event,px+tp*.05,py+tp*.05,tp*.9,tp*.9);
  }else if(v===5){sprite(ctx,'CANTEEN',3,px,py,tp,tp);
  }else if(v===6){sprite(ctx,'CANTEEN',6,px,py,tp,tp);
  }else if(v===7){sprite(ctx,id,id==='C'?13:7,px,py,tp,tp);}
 }
 for(const f of m.fixtures||[])sprite(ctx,id,f.sprite,tp*f.x,tp*f.y,tp*f.w,tp*f.h);
 if(id==='A'){
  ctx.fillStyle='#1c2021';ctx.fillRect(tp*6,tp*1.05,tp*8,tp*.72);
  ctx.strokeStyle='#786344';ctx.lineWidth=Math.max(1,tp*.035);ctx.strokeRect(tp*6,tp*1.05,tp*8,tp*.72);
  sprite(ctx,id,8,tp*4,tp*2,tp,tp);
  sprite(ctx,id,8,tp*15,tp*2,tp,tp);
 }
 // Light pools belong to doors and walls, preserving floor contrast for movement.
 ctx.save();ctx.globalCompositeOperation='screen';
 for(const e of m.exits||[]){
  const px=(e.x+.5)*tp,py=(e.y+.5)*tp,r=tp*1.6,g=ctx.createRadialGradient(px,py,0,px,py,r);
  g.addColorStop(0,'rgba(214,167,91,.15)');g.addColorStop(1,'rgba(214,167,91,0)');
  ctx.fillStyle=g;ctx.fillRect(px-r,py-r,r*2,r*2);
 }
 ctx.restore();
 const shade=ctx.createRadialGradient(width/2,height/2,height*.20,width/2,height/2,width*.64);
 shade.addColorStop(0,'rgba(5,10,18,0)');shade.addColorStop(1,'rgba(5,10,18,.35)');
 ctx.fillStyle=shade;ctx.fillRect(0,0,width,height);
 return c;
}
function draw(ctx,m,id,tp,ox,oy){
 if(!THEMES[id])return false;
 const a=atlas(id),t=atlas('TERRAIN');
 if(!a.ready||!t.ready||((id==='A'||id==='D')&&!atlas('SEATING').ready))return false;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 let layer=layers.get(id);
 if(!layer||layer.tp!==tp||layer.map!==m||layer.dpr!==dpr){
  layer={tp,dpr,map:m,canvas:build(m,id,tp,dpr)};layers.set(id,layer);
 }
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(layer.canvas,ox,oy,m.cols*tp,m.rows*tp);ctx.restore();
 renderedFrames++;lastRoom=id;return true;
}
window.RoomTiles={draw,sprite,decorAt,doorFacing,
 preload:ids=>{atlas('TERRAIN');atlas('SEATING');(ids||Object.keys(THEMES)).forEach(id=>{if(THEMES[id])atlas(id);});},
 status:()=>({renderedFrames,lastRoom,atlases:Object.fromEntries(Object.entries(atlases).map(([k,a])=>[k,{ready:a.ready,error:a.error,width:a.image.naturalWidth,height:a.image.naturalHeight,tiles:a.rects.length}]))})
};
atlas('TERRAIN');atlas('A');
})();
