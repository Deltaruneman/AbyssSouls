const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports=async function({evaluate,waitFor,key,click,send,screenshot,sleep}){
  const base=await evaluate("JSON.parse(localStorage.getItem('uit_savegame_v2'))");
  assert.equal(await evaluate("Object.keys(JSON.parse(localStorage.getItem('uit_checkpoint_v2')).state.scavenge).length"),6);
  const source=fs.readFileSync(require.resolve('../src/script.js'),'utf8');
  const itemFunctions=source.slice(source.indexOf('function tdHash('),source.indexOf('function tdNpcSpot('))+';return tdItemSpots;';
  function fixture(){
    const data=structuredClone(base);
    Object.assign(data.state,{playerRoom:'A',tdRoom:'A',tdSeed:42,tiuOn:false,monsterRoom:'E',introPending:false,tiuChase:{active:false,rooms:0,cooldownUntil:0},invulnUntil:99999,nextMonsterMoveAt:99999,nextNpcMoveAt:99999,nextEventAt:99999,guardians:{},activeEvents:{},scavenge:{},traps:{},npcApproach:undefined,npcRoom:{WIBU:'FIELD',LINH:'FIELD',TRONG:'FIELD',TOBY:'FIELD'},worldActors:{},npcWorld:{v:1,nextId:1,nextThink:99999,battles:[],tasks:{},cooldowns:{},pairs:{},history:[]}});
    return data;
  }
  async function load(data){
    await evaluate(`S.running=false;localStorage.setItem('uit_savegame_v2',${JSON.stringify(JSON.stringify(data))})`);
    await send('Page.reload');await waitFor("typeof TiuGame!=='undefined'");await click('#continueBtn');await waitFor('TiuGame.canExplore()');
    await evaluate(`window.actorFrames=[];window.materialFrames=[];window.runningPoses=0;window.frameProblems=[];window.paintFrame=null;
      window.renderClear=CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect=function(...args){
        if(this.canvas.id==='tdCanvas'){
          if(paintFrame){
            for(const id of paintFrame.expected)if(!paintFrame.npcs.some(n=>n.id===id))frameProblems.push('Missing arrival '+id);
            if(paintFrame.npcs.some(n=>n.order<paintFrame.door))frameProblems.push('Door over NPC');
          }
          paintFrame={order:0,door:-1,npcs:[],expected:RPG.aliveFighters().filter(f=>!f.isPlayer&&!f.inParty&&S.worldActors[f.id]?.room===S.playerRoom&&S.npcRoom[f.id]===S.playerRoom).map(f=>f.id)};
        }
        return renderClear.apply(this,args);
      };
      window.renderText=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
        if(this.canvas.id==='tdCanvas'&&paintFrame){
          paintFrame.order++;if(text==='➜')paintFrame.door=paintFrame.order;
          if(String(text).includes('Chạy mau')){
            const half=this.measureText(text).width/2,width=this.canvas.width/Math.min(2,devicePixelRatio||1);
            if(x-half<0||x+half>width||y<12)frameProblems.push('Clipped panic label');
          }
        }
        return renderText.call(this,text,x,y,...args);
      };
      window.renderDraw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        if(this.canvas.id==='tdCanvas'&&paintFrame)paintFrame.order++;
        if(img.src?.includes('/images/components/'))materialFrames.push({src:img.src,smooth:this.imageSmoothingEnabled});
        const id=Object.entries({WIBU:'wibu',LINH:'changlinh',TRONG:'trong',TOBY:'toby'}).find(([id,name])=>img.src?.endsWith('/icons/'+name+'.png'))?.[0];
        if(id){const a=S.worldActors[id];actorFrames.push({id,room:a?.room,visible:S.playerRoom,moving:a?.moving,panic:a?.panicking});if(this.canvas.id==='tdCanvas'&&paintFrame)paintFrame.npcs.push({id,order:paintFrame.order});}
        return renderDraw.call(this,img,...args);
      };
      window.renderPose=RoomAtmosphere.pose;RoomAtmosphere.pose=function(...args){if(args[1]&&args[2])runningPoses++;return renderPose(...args);};`);
  }
  for(const id of ['pin','wire','tape','pipe']){
    const data=fixture();data.state.scavenge={A:id};data.rpg.fighters.PLAYER.components[id]=0;
    await load(data);await waitFor("materialFrames.length>0");
    assert(await evaluate("materialFrames.every(f=>!f.smooth)"));
    await evaluate(`(()=>{const m=TD_MAPS.A,point=(new Function('S',${JSON.stringify(itemFunctions)}))(S)(m,'A')[0];const next=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>[point[0]+x,point[1]+y]).find(([x,y])=>[0,2,4,9].includes(m.tiles[y]?.[x]))||point;S.tdX=next[0]+.5;S.tdY=next[1]+.5;})()`);
    await waitFor(`TiuGame.touchState().interaction.includes(RPG.COMPONENTS['${id}'].name)`);
    await screenshot('ground-'+id);await key('e','KeyE');
    assert.equal(await evaluate("RPG.player().components['"+id+"']"),1);
    assert(await evaluate("!S.scavenge.A"));
  }
  // Observe actual rendered frames while NPCs walk and flee through every A exit.
  const exits=await evaluate('TD_MAPS.A.exits');
  for(const panic of [false,true])for(const exit of exits){
    const data=fixture();data.state.npcRoom.WIBU='A';data.state.tiuOn=panic;
    const point=await evaluate(`(()=>{const m=TD_MAPS.A,e=${JSON.stringify(exit)};return [[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>({x:e.x+x+.5,y:e.y+y+.5})).find(p=>[0,2,4,9].includes(m.tiles[Math.floor(p.y)]?.[Math.floor(p.x)]));})()`);
    data.state.worldActors.WIBU={room:'A',...point,to:exit.to,idle:0,panicking:panic};
    if(panic){
      const far=await evaluate(`(()=>{const m=TD_MAPS.A,list=[];for(let y=0;y<m.tiles.length;y++)for(let x=0;x<m.tiles[y].length;x++)if(m.tiles[y][x]===0)list.push({x:x+.5,y:y+.5});return list.sort((a,b)=>Math.hypot(b.x-${point.x},b.y-${point.y})-Math.hypot(a.x-${point.x},a.y-${point.y}))[0];})()`);
      data.state.monsterRoom='A';data.state.worldActors.TIU={room:'A',...far,to:null,idle:999};
    }
    await load(data);
    await waitFor("actorFrames.some(f=>f.id==='WIBU'&&f.moving)");
    if(panic){await waitFor('runningPoses>0');await screenshot('panic-'+exit.to);}
    await waitFor("S.npcRoom.WIBU!=='A'",12000);await sleep(120);
    assert(await evaluate("actorFrames.filter(f=>f.id==='WIBU').every(f=>f.room===f.visible)"),'Departed NPC flashed at a fallback position');
    assert(await evaluate("!TiuGame.roomNPCs().some(n=>n.id==='WIBU')"));
    assert.deepEqual(await evaluate('frameProblems'),[]);
  }
  for(const panic of [false,true]){
    const exit=exits[0],data=fixture();data.state.playerRoom=exit.to;data.state.tdRoom=exit.to;data.state.npcRoom.WIBU='A';data.state.tiuOn=panic;
    const points=await evaluate(`(()=>{const a=TD_MAPS.A,b=TD_MAPS['${exit.to}'],e=${JSON.stringify(exit)};
      const from=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>({x:e.x+x+.5,y:e.y+y+.5})).find(p=>[0,2,4,9].includes(a.tiles[Math.floor(p.y)]?.[Math.floor(p.x)]));
      const free=[];for(let y=0;y<b.tiles.length;y++)for(let x=0;x<b.tiles[y].length;x++)if(b.tiles[y][x]===0)free.push({x:x+.5,y:y+.5});return {from,player:free[Math.floor(free.length/2)]};})()`);
    data.state.tdX=points.player.x;data.state.tdY=points.player.y;
    data.state.worldActors.WIBU={room:'A',...points.from,to:exit.to,idle:0,panicking:panic};
    if(panic){data.state.monsterRoom='A';data.state.worldActors.TIU={room:'A',x:18.5,y:11.5,to:null,idle:999};}
    await load(data);await waitFor("S.npcRoom.WIBU===S.playerRoom");await sleep(150);
    assert.deepEqual(await evaluate('frameProblems'),[]);
    assert(await evaluate("actorFrames.some(f=>f.id==='WIBU'&&f.room===f.visible)"));
    await screenshot('npc-arrival-'+panic);
  }
  console.log('PASS: six initial loot points, four pixel materials drawn and collected, NPC walking/panic door transitions without ghost portraits, and sprint gait.');
};
