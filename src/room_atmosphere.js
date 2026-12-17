/* Room lighting and ambient animation. All coordinates are visual only. */
(function(root){
'use strict';
const profiles={
 A:{tint:'#08101c',ambient:.48,warm:'#e8bf80',outdoor:false,classic:true},
 B:{tint:'#091422',ambient:.39,warm:'#a9cad8',outdoor:false},
 C:{tint:'#06171d',ambient:.53,warm:'#79d6d0',outdoor:false,classic:true},
 D:{tint:'#131321',ambient:.37,warm:'#e4c491',outdoor:false},
 E:{tint:'#0b1324',ambient:.43,warm:'#a2bfdc',outdoor:false},
 LIB:{tint:'#15121c',ambient:.41,warm:'#edc78b',outdoor:false},
 CANTEEN:{tint:'#17151b',ambient:.26,warm:'#f0c77b',outdoor:false},
 PARK:{tint:'#071626',ambient:.37,warm:'#e7bc78',outdoor:true},
 FIELD:{tint:'#081a26',ambient:.33,warm:'#b9d8d5',outdoor:true},
 E_ROOFTOP:{tint:'#0b172c',ambient:.38,warm:'#a8c9ee',outdoor:true}
};
const layers=new Map();
let mask=null,maskKey=null,maskBuilds=0,last={frames:0};
const tile=(m,x,y)=>m.tiles[y]?.[x];
const solid=v=>[1,3,5,6,7,8].includes(v);
function random(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function hash(id){let n=2166136261;for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
function radial(ctx,x,y,r,color,alpha){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,'transparent');
 ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
}
function build(m,id,tp){
 const p=profiles[id],rnd=random(hash(id));
 const c=document.createElement('canvas');c.width=m.cols*tp;c.height=m.rows*tp;
 const ctx=c.getContext('2d'),lights=[],motes=[],w=c.width,h=c.height;
 // Floor marks are deliberately small and never resemble solid furniture.
 for(let y=1;y<m.rows-1;y++)for(let x=1;x<m.cols-1;x++){
  if(tile(m,x,y)!==0||rnd()>(p.classic ? .12 : .06))continue;
  ctx.save();ctx.translate((x+.5)*tp,(y+.5)*tp);ctx.rotate((rnd()-.5)*1.8);
  if(!p.outdoor){
   ctx.fillStyle='rgba(207,198,167,.40)';ctx.fillRect(-tp*.13,-tp*.08,tp*.26,tp*.17);
   ctx.strokeStyle='rgba(64,72,78,.6)';ctx.lineWidth=Math.max(.5,tp*.018);
   ctx.beginPath();ctx.moveTo(-tp*.08,-tp*.02);ctx.lineTo(tp*.08,-tp*.02);ctx.moveTo(-tp*.08,tp*.03);ctx.lineTo(tp*.04,tp*.03);ctx.stroke();
  }else{
   ctx.strokeStyle='rgba(140,172,181,.25)';ctx.lineWidth=Math.max(1,tp*.025);
   ctx.beginPath();ctx.ellipse(0,0,tp*.3,tp*.08,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
 }
 // Worn floor markings and tracks, baked once per room. Keep exits clear.
 if(!p.outdoor){
  const wear=random(hash(id+'-wear'));
  for(let y=1;y<m.rows-1;y++)for(let x=1;x<m.cols-1;x++){
   if(tile(m,x,y)!==0)continue;
   ctx.save();ctx.translate(x*tp,y*tp);
   if(p.classic){
    ctx.fillStyle='#07132430';
    ctx.fillRect(0,0,tp,1);ctx.fillRect(0,0,1,tp);
   }
   if(p.classic&&x===2&&y===2){
    ctx.font='900 '+Math.round(tp*.62)+'px monospace';
    ctx.fillStyle='#f6e3bd45';ctx.fillText(id,tp*.1,tp*.78);
   }else if(p.classic&&y===Math.floor(m.rows/2)){
    ctx.fillStyle='#e9bd6c50';
    ctx.fillRect(tp*.08,tp*.82,tp*.77,tp*.045);
   }else if(wear()<(p.classic ? .045 : .025)){
    ctx.translate(tp*.5,tp*.5);ctx.rotate(wear()*3);
    for(let i=-2;i<=2;i++){
     const dx=(i%2)*.11*tp,dy=i*.19*tp;
     ctx.fillStyle='rgba(62,17,22,'+(.36-i*.09)+')';
     ctx.fillRect(dx,dy,tp*.08,tp*.095);
     ctx.fillRect(dx,dy+tp*.115,tp*.08,tp*.04);
    }
   }
   ctx.restore();
  }
 }
 // The original hall and lab have painted windows instead of wall sprites.
 for(let x=3;x<m.cols-2;x+=5){
  if(tile(m,x,0)!==1)continue;
  lights.push({x:x+.5,y:.85,r:p.outdoor?4:3.4});
  if(p.classic){
   const px=(x+.5)*tp,py=tp*.7;
   ctx.fillStyle='#23303d';ctx.fillRect(px-tp*.65,tp*.10,tp*1.3,tp*.43);
   ctx.fillStyle='#79a2b5';ctx.fillRect(px-tp*.59,tp*.14,tp*1.18,tp*.30);
   ctx.fillStyle='#263a49';ctx.fillRect(px-tp*.025,tp*.14,tp*.05,tp*.31);
   const beam=ctx.createLinearGradient(px,py,px,py+tp*4);
   beam.addColorStop(0,'rgba(137,180,207,.15)');beam.addColorStop(1,'rgba(137,180,207,0)');
   ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(px-tp*.5,py);ctx.lineTo(px+tp*.5,py);ctx.lineTo(px+tp*2,py+tp*4);ctx.lineTo(px-tp,py+tp*4);ctx.closePath();ctx.fill();
   ctx.shadowBlur=tp*.25;ctx.shadowColor=p.warm;ctx.fillStyle=p.warm;
   ctx.fillRect(px-tp*.28,tp*.60,tp*.56,tp*.07);ctx.shadowBlur=0;
   continue;
  }
  if(!['B','D','FIELD'].includes(id))continue;
  const px=(x+.5)*tp,py=tp*.89;
  const beam=ctx.createLinearGradient(px,py,px,py+tp*4);
  beam.addColorStop(0,'#94cdff36');beam.addColorStop(1,'#94cdff00');
  ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(px-tp*.4,py);ctx.lineTo(px+tp*.4,py);
  ctx.lineTo(px+tp*2,py+tp*4);ctx.lineTo(px-tp,py+tp*4);ctx.closePath();ctx.fill();
 }
 if(!p.classic)for(const x of [0,m.cols-1])for(const y of [3,m.rows-4]){
  if(tile(m,x,y)===1)lights.push({x:x+.5,y:y+.5,r:2.8});
 }
 for(const e of m.exits||[])lights.push({x:e.x+.5,y:e.y+.5,r:1.7});
 for(const f of m.fixtures||[])lights.push({x:f.x+f.w/2,y:f.y+.3,r:2.2});
 for(let y=1;y<m.rows-1;y++)for(let x=1;x<m.cols-1;x++){
  const v=tile(m,x,y);
  if([3,5,6,7].includes(v))lights.push({x:x+.5,y:y+.5,r:v===5?3:1.5});
  if(v!==8)continue;
  // Ground shadows extend away from ceiling lights without altering collision.
  ctx.fillStyle='rgba(5,9,17,.20)';ctx.beginPath();
  ctx.moveTo(x*tp+tp*.05,(y+1)*tp-tp*.10);ctx.lineTo((x+1)*tp-tp*.05,(y+1)*tp-tp*.10);
  ctx.lineTo((x+1)*tp+tp*.2,(y+1)*tp+tp*.25);ctx.lineTo(x*tp+tp*.2,(y+1)*tp+tp*.25);ctx.closePath();ctx.fill();
 }
 // Small wall notices lend each building a lived-in identity.
 const notices={A:'UIT',B:'LỚP HỌC',C:'PHÒNG MÁY',D:'TỰ HỌC',E:'THANG MÁY',LIB:'GIỮ YÊN LẶNG',CANTEEN:'CĂN TIN',PARK:'BÃI XE',FIELD:'SÂN BÓNG',E_ROOFTOP:'KHU VỰC HẠN CHẾ'};
 const signX=[m.cols/2,5,m.cols-5].find(x=>!(m.exits||[]).some(e=>e.y===m.rows-1&&Math.abs(e.x+.5-x)<2.3));
 if(p.classic){
  const x=[6,11,m.cols-3].find(x=>!(m.exits||[]).some(e=>e.y<=1&&Math.abs(e.x+.5-x)<2.3))||6;
  ctx.fillStyle='#243039';ctx.fillRect((x-1.8)*tp,tp*.04,tp*3.6,tp*.48);
  ctx.fillStyle='#cbbd9b';ctx.font='bold '+Math.max(5,Math.round(tp*.21))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(notices[id],x*tp,tp*.29,tp*3.4);
 }else if(signX){
  const sy=(m.rows-.5)*tp;
  ctx.fillStyle=p.warm;ctx.fillRect((signX-1.76)*tp,sy-tp*.275,tp*3.52,tp*.55);
  ctx.fillStyle='#121623';ctx.fillRect((signX-1.73)*tp,sy-tp*.245,tp*3.46,tp*.49);
  ctx.fillStyle=p.warm;ctx.font='bold '+Math.max(5,Math.round(tp*.23))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(notices[id],signX*tp,sy,tp*3.3);
 }
 for(let n=0;n<(p.outdoor?22:14);n++)motes.push({x:rnd()*m.cols,y:1+rnd()*(m.rows-2),phase:rnd()*6.28,speed:.08+rnd()*.12});
 // Keep static artwork bounded to one cached canvas per room.
 const glow=document.createElement('canvas');glow.width=Math.ceil(w*.5);glow.height=Math.ceil(h*.5);
 const glowCtx=glow.getContext('2d');glowCtx.scale(.5,.5);glowCtx.globalCompositeOperation='screen';
 for(const light of lights)radial(glowCtx,light.x*tp,light.y*tp,light.r*tp,p.warm,.15);
 // Keep furniture silhouettes readable in the dark between light sources.
 if(!p.classic)for(let y=1;y<m.rows-1;y++)for(let x=1;x<m.cols-1;x++){
  if(tile(m,x,y)===8)radial(glowCtx,(x+.5)*tp,(y+.4)*tp,tp*.84,p.warm,.12);
 }
 return {map:m,tp,canvas:c,glow,lights,motes,width:w,height:h};
}
function layer(m,id,tp){
 let a=layers.get(id);
 if(!a||a.map!==m||a.tp!==tp){a=build(m,id,tp);layers.set(id,a);}
 return a;
}
function visibility(m,x,y,r=3.8){
 const points=[];
 for(let n=0;n<80;n++){
  const angle=n*Math.PI*2/80,dx=Math.cos(angle),dy=Math.sin(angle);
  let d=.12;
  for(;d<r;d+=.12)if(solid(tile(m,Math.floor(x+dx*d),Math.floor(y+dy*d)))||tile(m,Math.floor(x+dx*d),Math.floor(y+dy*d))===undefined)break;
  points.push([x+dx*Math.min(d,r),y+dy*Math.min(d,r)]);
 }
 return points;
}
function floor(ctx,m,id,tp,ox,oy){
 if(!profiles[id])return;
 const a=layer(m,id,tp);
 ctx.save();ctx.beginPath();ctx.rect(ox,oy,a.width,a.height);ctx.clip();ctx.drawImage(a.canvas,ox,oy);ctx.restore();
}
function danger(s,x,y){
 if(!s.tiuOn||s.escapedRooftop)return 0;
 const a=s.worldActors?.TIU;
 const distance=a&&a.room===s.playerRoom?Math.hypot(a.x-x,a.y-y):Infinity;
 return Math.max(s.tiuChase?.active ? .32 : 0,Number.isFinite(distance)?1-Math.min(1,distance/10):0);
}
function lighting(ctx,m,id,tp,ox,oy,o){
 if(!profiles[id])return;
 const p=profiles[id],a=layer(m,id,tp),scale=.5,w=Math.ceil(a.width*scale),h=Math.ceil(a.height*scale);
 if(!mask)mask=document.createElement('canvas');
 if(mask.width!==w||mask.height!==h){mask.width=w;mask.height=h;maskKey=null;}
 if(!maskKey||maskKey.layer!==a||maskKey.x!==o.x||maskKey.y!==o.y||maskKey.blackout!==!!o.blackout){
 const g=mask.getContext('2d');g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,a.width,a.height);
 // Ambient darkness stays translucent so routes remain legible on small screens.
 g.globalCompositeOperation='source-over';g.globalAlpha=p.ambient+(o.blackout ? .10 : 0);g.fillStyle=p.tint;g.fillRect(0,0,a.width,a.height);g.globalAlpha=1;
 g.globalCompositeOperation='destination-out';
 for(const light of a.lights)radial(g,light.x*tp,light.y*tp,light.r*tp,'#fff',.72);
 const points=visibility(m,o.x,o.y),px=o.x*tp,py=o.y*tp;
 g.save();g.beginPath();points.forEach(([x,y],n)=>n?g.lineTo(x*tp,y*tp):g.moveTo(x*tp,y*tp));g.closePath();g.clip();
 radial(g,px,py,tp*3.8,'#fff',.90);g.restore();
 g.globalCompositeOperation='source-over';
 maskKey={layer:a,x:o.x,y:o.y,blackout:!!o.blackout};maskBuilds++;
 }
 ctx.save();ctx.beginPath();ctx.rect(ox,oy,a.width,a.height);ctx.clip();ctx.drawImage(mask,ox,oy,a.width,a.height);
 // Soft colored pools add warmth without full-screen flashes.
 ctx.globalCompositeOperation='screen';
 const wave=o.flash&&!o.reduced?1+Math.sin(o.time*.8)*.035:1;
 const threat=o.danger||0;
 ctx.globalAlpha=(o.blackout ? .045 : .10)*wave/.15*(1-.75*threat);ctx.drawImage(a.glow,ox,oy,a.width,a.height);
 if(threat){
  // Darken only the floor beyond the player. Actors and exit icons draw later.
  const px=ox+o.x*tp,py=oy+o.y*tp;
  const shade=ctx.createRadialGradient(px,py,tp*1.3,px,py,tp*6);
  shade.addColorStop(0,'transparent');shade.addColorStop(1,'#11091e');
  ctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=threat*(o.flash&&!o.reduced ? .38+.04*Math.sin(o.time*3) : .38);
  ctx.fillStyle=shade;ctx.fillRect(ox,oy,a.width,a.height);
 }
 ctx.restore();
 last={frames:last.frames+1,room:id,lights:a.lights.length,motes:o.reduced?0:a.motes.length,maskBuilds,time:o.time,cacheSize:layers.size};
}
function foreground(ctx,m,id,tp,ox,oy,o){
 if(!profiles[id]||o.reduced)return;
 const a=layer(m,id,tp),p=profiles[id];
 ctx.save();ctx.beginPath();ctx.rect(ox+tp,oy+tp,(m.cols-2)*tp,(m.rows-2)*tp);ctx.clip();
 if(p.outdoor){
  ctx.strokeStyle='rgba(175,202,222,.18)';ctx.lineWidth=Math.max(.6,tp*.018);
  for(const dot of a.motes){
   const x=ox+((dot.x+o.time*.5)%m.cols)*tp,y=oy+((dot.y+o.time*dot.speed*12)%m.rows)*tp;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-tp*.12,y+tp*.42);ctx.stroke();
  }
 }else{
  ctx.fillStyle='rgba(222,217,184,.20)';
  for(const dot of a.motes){
   const x=ox+(dot.x+Math.sin(o.time*dot.speed+dot.phase)*.18)*tp;
   const y=oy+((dot.y-o.time*dot.speed*.15+m.rows*100)%m.rows)*tp;
   ctx.fillRect(x,y,Math.max(.7,tp*.025),Math.max(.7,tp*.025));
  }
 }
 ctx.restore();
}
// Leave the wisps in room coordinates so old smoke stays on the path at a turn.
// This short visual history is independent of the save and the gameplay RNG.
let wake=null;
function tiuWake(ctx,a,atlas,tp,ox,oy,time,chasing){
 if(!a||!atlas){wake=null;return;}
 if(wake?.actor!==a||wake.room!==a.room||time<wake.time||time-wake.time>.3||
    Math.hypot(a.x-wake.x,a.y-wake.y)>1.5){
  wake={actor:a,room:a.room,x:a.x,y:a.y,time,travel:0,index:0,smoke:[]};
  return;
 }
 const w=wake,dx=a.x-w.x,dy=a.y-w.y,dist=Math.hypot(dx,dy);
 const spacing=chasing ? .63 : .78;
 if(a.moving&&dist>0){
  w.travel+=dist;
  while(w.travel>=spacing){
   w.travel-=spacing;
   const frame=w.index++%4;
   // Alternate sides without keeping all the faces on the same side.
   const side=(frame===0||frame===3)?1:-1;
   w.smoke.push({x:a.x-dx*w.travel/dist,y:a.y-dy*w.travel/dist,
     angle:Math.atan2(dy,dx),born:time,life:chasing ? .86 : 1.04,frame,side,chasing});
   if(w.smoke.length>9)w.smoke.shift();
  }
 }
 w.x=a.x;w.y=a.y;w.time=time;
 const sw=atlas.naturalWidth/2,sh=atlas.naturalHeight/2;
 for(let i=0;i<w.smoke.length;){
  const f=w.smoke[i],age=(time-f.born)/f.life;
  if(age>=1){w.smoke.splice(i,1);continue;}
  const size=tp*(f.chasing?1.85:1.46)*(1-.36*age)*(1+.1*Math.sin(f.born*13));
  ctx.save();
  ctx.translate(ox+f.x*tp,oy+(f.y-.25*age)*tp);
  ctx.rotate(f.angle);
  ctx.translate(-tp*.36,f.side*tp*(.16+.38*age+.13*Math.sin(time*5+f.frame)));
  ctx.rotate(f.side*(.08+age*.32));
  ctx.globalAlpha=(f.chasing ? .95 : .69)*Math.min(1,age*9)*(1-age*age);
  ctx.drawImage(atlas,(f.frame%2)*sw,Math.floor(f.frame/2)*sh,sw,sh,-size*.7,-size*.5,size,size);
  ctx.restore();
  i++;
 }
}
function pose(time,moving,sprinting,reduced,phase=0,facing={x:0,y:1}){
 const t=reduced?0:time,step=moving&&!reduced?Math.sin(t*(sprinting?19:12)+phase):0;
 const length=Math.hypot(facing.x,facing.y),valid=Number.isFinite(length)&&length>1e-8;
 const x=valid?facing.x/length:0,y=valid?facing.y/length:1,lean=moving?step*.025:0;
 return {bob:reduced?0:moving?Math.abs(step)*(sprinting ? .068 : .045):Math.sin(t*2+phase)*.012,step:step*(sprinting ? .17 : .13),lean,
  heading:Math.atan2(-x,y),leanX:y*lean,leanY:-x*lean};
}
root.RoomAtmosphere={floor,lighting,foreground,tiuWake,pose,visibility,danger,status:()=>({...last})};
})(typeof window!=='undefined'?window:globalThis);
