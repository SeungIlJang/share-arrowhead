// 모두의 화살촉 — 헤드리스 검증 하네스
//   node tools/harness.js index.html
// DOM·캔버스를 스텁해 게임 스크립트를 그대로 구동한다. 지오메트리·난이도·손감각·
// 보상 계층·일일 도전·공유 카드·광고 중단 스위치까지 한 파일에서 본다.
const fs=require('fs'), vm=require('vm');
const HTML=process.argv[2]||'index.html';
const src=fs.readFileSync(HTML,'utf8');
const code=src.match(/<script>([\s\S]*)<\/script>/)[1];

const noop=()=>{};
function makeCtx(){ const g={addColorStop:noop};
  return new Proxy({},{get(t,k){
    if(k==='createLinearGradient'||k==='createRadialGradient')return()=>g;
    if(k==='measureText')return()=>({width:10});
    if(k in t)return t[k]; return noop; }, set(t,k,v){t[k]=v;return true;}}); }

const EXPORTS=`;globalThis.__a={
  get state(){return state},set state(v){state=v},
  get stage(){return stage},set stage(v){stage=v},
  get angle(){return angle},set angle(v){angle=v},
  get power(){return power},set power(v){power=v},
  get wind(){return wind},set wind(v){wind=v},
  get pot(){return pot},get mod(){return mod},get arrow(){return arrow},
  get inCount(){return inCount},get camY(){return camY},
  get aLo(){return aLo},get aHi(){return aHi},get vLo(){return vLo},get vHi(){return vHi},
  get ground(){return ground},get crosses(){return crosses},
  dir,padX,padY,originX,originY,riseFor,tierY,gravity,spanOf,riseOf,spanRatio,
  setupStage,layoutStage,calibrate,newArrow,launch,update,render,nextStage,
  idealPower,solveSpeed,entryTan,judge,mouthWindow,startGame,resize,simArc,simArcV,drawAimGuides,setAim,swipeToSpeed,speedToPow,
  demoOn,demoShot,get demoT(){return demoT},set demoT(v){demoT=v},get meta(){return meta},
  get arrowsLeft(){return arrowsLeft},set arrowsLeft(v){arrowsLeft=v},get quota(){return quota},
  get score(){return score},set score(v){score=v},get best(){return best},get runStats(){return runStats},
  AMAX_HARD,ZONE,earWindow,bodyHalf,gameOver,finishIn,
  get ADS_ENABLED(){return ADS_ENABLED},get AD_BANNER(){return AD_BANNER},get AD_INTER(){return AD_INTER},
  get AD_REWARD(){return AD_REWARD},get bannerShown(){return bannerShown},set bannerShown(v){bannerShown=v},
  bottomRes,inBannerZone,showBanner,hideBanner,
  get bannerCreated(){return bannerCreated},
  get mode(){return mode},set mode(v){mode=v},get daily(){return daily},
  get rngState(){return rngState},set rngState(v){rngState=v},
  rollDaily,dailyView,seedFrom,todayKey,prevKey,shareText,makeCard,paintStartScreen,
  ACH,MARKS,nextMark,markAt,HAND_GRADES,HAND_MIN,HAND_N,handGrade,recordThrow,unlock,
  get brokeRecord(){return brokeRecord},get perfectRun(){return perfectRun},
  get aimPow(){return aimPow},get aimSpeed(){return aimSpeed},get needPow(){return needPow},get lastZone(){return lastZone},get dragging(){return dragging} };`;

/** 게임을 한 벌 띄운다. store 를 넘기면 그 localStorage 를 그대로 물려받으므로
 *  **앱을 다시 켠 상황**을 만들 수 있다 — 기록이 진짜 남았는지는 그래야 확인된다. */
function boot(store, w, h){
  store = store || {};
  const els={};
  function el(id){ if(!els[id])els[id]={id,textContent:'',innerHTML:'',className:'',style:{},_c:new Set(),
    classList:{add(c){els[id]._c.add(c)},remove(c){els[id]._c.delete(c)},contains(c){return els[id]._c.has(c)}},
    addEventListener:noop,getContext:makeCtx,width:0,height:0}; return els[id]; }
  const sandbox={ console, innerWidth:w||375, innerHeight:h||812, devicePixelRatio:2,
    addEventListener:noop, requestAnimationFrame:noop,
    document:{ getElementById:el, addEventListener:noop,
      createElement:()=>({style:{},getContext:makeCtx,toBlob:cb=>cb({}),click:noop,select:noop,remove:noop,appendChild:noop}),
      body:{classList:{add:noop,remove:noop},appendChild:noop} },
    localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},
                  removeItem:k=>{delete store[k]}},
    navigator:{vibrate:noop}, performance:{now:()=>0}, screen:{}, setTimeout:noop,
    Math,JSON,parseInt,parseFloat,isNaN };
  sandbox.window=sandbox;
  const ctx=vm.createContext(sandbox);
  vm.runInContext(code+EXPORTS, ctx, {filename:'tuho.js'});
  return {A:sandbox.__a, els, store, sandbox};
}

const game=boot();
const {els, store, sandbox}=game;
const A=game.A;

let fails=0, warns=0;
const ok=(c,l,g)=>{ if(c)console.log('  ✓ '+l+(g?'  '+g:'')); else{fails++;console.log('  ✗ '+l+(g?'  '+g:''));} };
const warn=(c,l,g)=>{ if(c)console.log('  ✓ '+l+(g?'  '+g:'')); else{warns++;console.log('  ! '+l+(g?'  '+g:''));} };
const hdr=t=>console.log('\n== '+t+' ==');
const W=()=>sandbox.innerWidth, H=()=>sandbox.innerHeight;

/** 변주를 끈 무대. 4층부터 무작위 변주(바람·흔들·좁힘)가 붙어 측정값이 실행마다 흔들린다.
 *  난이도·적중률을 재는 검사는 전부 이걸 써야 한다 — 흔들리는 검사는 느슨한 검사보다 나쁘다. */
function plain(s){
  A.state='start'; A.stage=s; A.setupStage();
  for(const k of Object.keys(A.mod)) delete A.mod[k];
  A.layoutStage(); A.calibrate(); A.wind=0;
}

hdr('1. 지그재그 배치');
{
  const rows=[];
  for(let s=1;s<=6;s++){ A.stage=s; A.setupStage();
    rows.push({s,dir:A.dir(),pad:A.padX(),pot:A.pot.baseX,rise:A.riseFor(s)}); }
  for(const r of rows)
    console.log(`  ${r.s}층  방향 ${r.dir>0?'→':'←'}  발사대 x=${r.pad.toFixed(0).padStart(3)}  항아리 x=${r.pot.toFixed(0).padStart(3)}  상승 ${r.rise.toFixed(0)}px`);
  ok(rows.every(r=>r.s%2===1?r.dir>0:r.dir<0),'홀수층은 오른쪽으로, 짝수층은 왼쪽으로 던진다');
  ok(rows.every(r=>Math.abs(r.pot-r.pad)>W()*0.6),'매 발이 화면 폭의 60% 이상을 가로지른다');
  ok(rows.every((r,i)=>i===0||Math.abs(r.pad-rows[i-1].pot)<1),'이번 층 발사대 = 지난 층 항아리 자리 (올라섰다)');
  ok(rows.every((r,i)=>i===0||r.rise>=rows[i-1].rise),'층이 오를수록 상승폭이 커진다');
}

hdr('2. 좌우 대칭 — 던지는 방향이 난이도를 바꾸면 안 된다');
{
  const snap=s=>{ A.stage=s; A.setupStage();
    return {span:A.spanOf(),rise:A.riseOf(),mouth:A.pot.mouth,aLo:A.aLo,aHi:A.aHi,
            ratio:A.spanOf()/A.pot.mouth}; };
  const odd=snap(5), even=snap(6);
  console.log(`  5층(→) 사거리 ${odd.span.toFixed(0)} 입구 ${odd.mouth.toFixed(1)} 각도 ${odd.aLo}~${odd.aHi}`);
  console.log(`  6층(←) 사거리 ${even.span.toFixed(0)} 입구 ${even.mouth.toFixed(1)} 각도 ${even.aLo}~${even.aHi}`);
  ok(Math.abs(odd.span-even.span)<1,'좌우 사거리가 같다');
  ok(Math.abs(odd.aHi-even.aHi)<=1 && Math.abs(odd.aLo-even.aLo)<=1,'좌우 조준 범위가 같다');
}

hdr('3. 각도 상한 — 궤적이 화면 밖으로 날아가면 안 된다');
{
  let worst=0, where='';
  for(let s=1;s<=30;s++){
    A.stage=s; A.setupStage();
    for(const a of [A.aLo, Math.round((A.aLo+A.aHi)/2), A.aHi]){
      A.angle=a; const p=A.idealPower(); if(p==null) continue;
      const v=A.vLo+(A.vHi-A.vLo)*p, th=a*Math.PI/180;
      const apex=(v*Math.sin(th))**2/(2*A.gravity());
      const top=A.originY()-apex;                 // 화면 y (작을수록 위)
      if(-top>worst){ worst=-top; where=`${s}층 ${a}°`; }
    }
  }
  ok(worst<=0,'모든 층·모든 각도에서 궤적이 화면 위를 넘지 않는다', worst>0?`${worst.toFixed(0)}px 초과 (${where})`:'여유 있음');
  // 각도 폭이 살아있는가
  const bands=[];
  for(const s of [1,5,10,20,30]){ A.stage=s; A.setupStage(); bands.push(`${s}층 ${A.aLo}~${A.aHi}°(${A.aHi-A.aLo+1}개)`); }
  console.log('  '+bands.join('  '));
  let thin=null;
  for(let s=1;s<=30;s++){ A.stage=s; A.setupStage(); if(A.aHi-A.aLo+1<8){ thin=`${s}층 ${A.aHi-A.aLo+1}개`; break; } }
  ok(thin===null,'모든 층에서 조준 선택지가 8개 이상', thin||'');
}

hdr('3b. 조준 점선이 실제로 항아리로 가는가');
{
  // 실기기에서 '점선이 반대로 날아간다'가 발견됐다. 물리(launch)는 방향을 탔는데
  // 예측 궤적(simArc)은 안 타서, 좌우 어느 쪽이든 오른쪽으로만 그렸다.
  // 변주는 끈다. 이 검사가 보는 건 dir() 미러링이고, 흔들 항아리(sway)에서는
  // idealPower() 가 '도착할 때의 위치' 를 겨누므로 '지금 위치' 와 비교하면 어긋난다
  // — 게임 버그가 아니라 검사의 의미 불일치다. 변주 안전성은 §8c 가 본다.
  let bad=[];
  for(let s2=1;s2<=12;s2++){
    plain(s2);
    A.angle=Math.round((A.aLo+A.aHi)/2);
    const p=A.idealPower(); if(p==null){ bad.push(s2+'층 사거리밖'); continue; }
    const pts=A.simArc(A.angle*Math.PI/180, A.vLo+(A.vHi-A.vLo)*p, 1, false);
    // 궤적이 항아리 입구를 지나가야 한다 (끝점만 보면 지나친 경우를 놓친다).
    // 꼭짓점이 아니라 **선분**까지의 거리를 잰다 — simArc 는 1/36초마다 점을 남겨
    // 샘플 간격이 ~33px 인데, 입구 반폭이 그보다 좁아지면(후반 층·좁힘 변주)
    // 궤적이 입구를 제대로 지나가도 꼭짓점 거리로는 벗어난 것처럼 보인다.
    let d=1e9;
    for(let i=1;i<pts.length;i++){
      const ax=pts[i-1].x, ay=pts[i-1].y, bx=pts[i].x, by=pts[i].y;
      const vx=bx-ax, vy=by-ay, L2=vx*vx+vy*vy;
      const t=L2>0 ? Math.max(0,Math.min(1,((A.pot.x-ax)*vx+(A.pot.rimY-ay)*vy)/L2)) : 0;
      d=Math.min(d,Math.hypot(ax+vx*t-A.pot.x, ay+vy*t-A.pot.rimY));
    }
    if(d>A.pot.mouth/2) bad.push(s2+'층 점선이 입구에서 '+d.toFixed(0)+'px 벗어남');
  }
  if(bad.length) console.log('    '+bad.slice(0,5).join(', '));
  ok(bad.length===0,'이상 파워 예측 궤적의 끝이 항아리 입구에 닿는다 (좌·우 모두)', bad.length?bad.length+'층 실패':'');
  // 진입각 배지가 음수로 뜨지 않아야 한다
  let neg=null;
  for(let s2=1;s2<=12;s2++){ A.stage=s2; A.setupStage();
    for(let a=A.aLo;a<=A.aHi;a++){ const t=A.entryTan(a); if(t!=null&&t<0){ neg=s2+'층 '+a+'°'; break; } }
    if(neg)break; }
  ok(neg===null,'진입각이 음수로 계산되지 않는다', neg||'');
}

hdr('4. 자동 플레이 — 이상 파워로 쏘면 양방향 모두 들어간다');
{
  function shot(s,a){
    A.state='start'; A.stage=s; A.setupStage(); A.wind=0; A.newArrow(); A.angle=a;
    const p=A.idealPower(); if(p==null) return 'unreachable';
    A.setAim(a,p); A.launch();
    let t=0; while(A.state==='fly'&&t<8){ A.update(1/120); t+=1/120; }
    return A.inCount>0?'in':'miss';
  }
  let hit=0,tried=0,bad=[];
  for(let s=1;s<=20;s++){
    A.stage=s; A.setupStage();
    for(const a of [A.aLo+1, Math.round((A.aLo+A.aHi)/2), A.aHi-1]){
      tried++; const r=shot(s,a); if(r==='in')hit++; else bad.push(`${s}층 ${a}°→${r}`);
    }
  }
  if(bad.length) console.log('    실패: '+bad.slice(0,8).join(', ')+(bad.length>8?` 외 ${bad.length-8}`:''));
  console.log(`  적중 ${hit}/${tried}`);
  ok(hit===tried,'좌·우 양방향 모두 이상 파워 = 100% 적중');
}

hdr('5. 층 전환 카메라');
{
  A.startGame('endless');
  const s0=A.stage, pad0=A.padX(), pot0=A.pot.baseX;
  A.state='clear';
  let t=0, seen=[]; while(A.stage===s0 && t<3){ A.update(1/60); t+=1/60; seen.push(A.camY); }
  ok(A.stage===s0+1,'전환이 끝나면 다음 층으로 올라간다', `${s0} → ${A.stage}`);
  ok(A.camY===0,'전환 후 카메라가 제자리로 돌아온다', 'camY='+A.camY);
  ok(Math.max(...seen)>0,'전환 중 세계가 아래로 흐른다', '최대 '+Math.max(...seen).toFixed(0)+'px');
  ok(Math.abs(A.padX()-pot0)<1,'새 발사대가 직전 항아리 자리다', `${A.padX().toFixed(0)} vs ${pot0.toFixed(0)}`);
  ok(A.dir()!==(s0%2===1?1:-1),'방향이 반대로 바뀐다');
}

hdr('6. 기기가 달라도 난이도가 같은가');
{
  const devs=[[320,568,'소형'],[375,812,'기준'],[430,932,'최대']];
  const st=[1,5,10,20];
  const tab={};
  for(const [w,h,nm] of devs){
    sandbox.innerWidth=w; sandbox.innerHeight=h; A.resize();
    tab[nm]=st.map(s=>{ A.stage=s;
      let p=null; for(let i=0;i<200;i++){A.setupStage(); if(A.mod.mouthMul===1){p=1;break;}}
      if(!p)A.setupStage();
      return A.spanOf()/A.pot.mouth; });
    console.log(`  ${nm} ${w}x${h}  사거리/입구 = ${tab[nm].map(v=>v.toFixed(2).padStart(5)).join(' ')}`);
  }
  let worst=0; for(const [,,nm] of devs) tab[nm].forEach((v,i)=>{ worst=Math.max(worst,Math.abs(v/tab['기준'][i]-1)); });
  ok(worst<=0.02,'기기별 난이도 편차 2% 이내',(worst*100).toFixed(1)+'%');
  sandbox.innerWidth=375; sandbox.innerHeight=812; A.resize();
}

hdr('7b. 형상이 화면/발판에 들어가는가');
{
  // 사거리가 길어지면 입구도 같이 커진다(난이도를 비율로 묶었으므로).
  // 그래서 항아리가 발판보다 커지는 일이 생긴다 — 실제로 1층에서 폭 182px 가 나왔다.
  const colF=0.28, tierF=0.33;
  ok(colF+tierF*2<=1.0,'기둥 + 발판 2개가 화면 폭에 들어간다',
     `${colF}+${tierF}×2 = ${(colF+tierF*2).toFixed(2)}W`);
  let bad=[];
  for(let s=1;s<=30;s++){
    A.stage=s;
    let p=null; for(let i=0;i<200;i++){ A.setupStage(); if(A.mod.mouthMul===1){p=1;break;} }
    if(!p) A.setupStage();
    const tierW=W()*tierF;
    if(A.pot.w>tierW*0.95) bad.push(`${s}층 항아리 ${A.pot.w.toFixed(0)} > 발판 ${tierW.toFixed(0)}`);
    // 항아리는 목표 층 발판 '위에' 서 있어야 한다
    if(Math.abs((A.pot.rimY+A.pot.h)-A.tierY(s))>0.5) bad.push(`${s}층 항아리가 발판에 안 붙음`);
    // 목표 층은 현재 층보다 위
    if(!(A.tierY(s)<A.padY())) bad.push(`${s}층 목표가 현재 층보다 아래`);
  }
  if(bad.length) console.log('    '+bad.slice(0,5).join(', '));
  ok(bad.length===0,'모든 층에서 항아리가 발판 위에 온전히 올라간다', bad.length?bad.length+'건':'');
  A.stage=1; A.setupStage();
  console.log(`  1층 입구 ${A.pot.mouth.toFixed(1)} 항아리폭 ${A.pot.w.toFixed(0)} / 발판 ${(W()*tierF).toFixed(0)}`);
}

hdr('7c. 빗나감 단서 — 발판에 꽂혀 탄착군이 남는가');
{
  // 한 층 안에서 연달아 던진다 (setupStage 를 매 발 부르면 단서가 초기화되어 실제와 다르다)
  A.state='start'; A.stage=6; A.setupStage(); A.wind=0;
  let stuckCnt=0, tried=0, inCnt=0;
  for(const err of [-0.45,-0.30,0.30,0.45,0.60]){
    A.newArrow();
    A.angle=Math.round((A.aLo+A.aHi)/2);
    const p=A.idealPower(); if(p==null) continue;
    const n0=A.ground.length, i0=A.inCount;
    A.setAim(A.angle,Math.max(0,Math.min(1,p+err))); A.launch();
    let t=0; while(A.state==='fly'&&t<8){ A.update(1/120); t+=1/120; }
    tried++; if(A.ground.length>n0) stuckCnt++; if(A.inCount>i0) inCnt++;
  }
  console.log(`  비껴 쏜 ${tried}발 중 발판에 꽂힌 것 ${stuckCnt}발`);
  console.log('  들어간 것 '+inCnt+'발 · 입구면 통과 자국 '+A.crosses.length+'개 누적');
  // 항아리가 발판을 거의 덮어 꽂힐 자리가 좁다. 그래서 '입구면 통과 자국'이 주 단서다.
  ok(A.crosses.length>0,'빗나간 발의 입구면 통과 지점이 단서로 남는다', A.crosses.length+'개');
  ok(A.crosses.length<=3,'자국은 최근 3발까지만 (화면이 지저분해지지 않게)', A.crosses.length+'개');
  const onTier=A.ground.every(g=>g.y!=null);
  ok(onTier,'꽂힌 화살이 발판 높이에 기록된다(바닥 고정이 아님)');
}

hdr('8b. 구 기록 보관 (v0.6 → 세로 등반)');
{
  // 전에는 ok(true,'예외 없음') 뿐이었다. 그래서 이관이 **v0.7 기록까지 집어삼키는**
  // 버그를 놓쳤다(§20 참조). 이제 세 가지 세이브를 실제로 넣어 보고 결과를 본다.

  // ① 진짜 v0.6 세이브 — 판 번호가 없고 기록이 있다 → 따로 보관하고 새로 시작
  const old=boot({tuho_best:'1234', tuho_meta:JSON.stringify({bestStage:9,totalIn:40,ach:{in1:1}})}).A;
  old.startGame('endless');
  ok(old.best===0 && old.meta.bestStage===1,'v0.6 기록은 0 에서 새로 시작한다',
     'best='+old.best+' bestStage='+old.meta.bestStage);
  ok(old.meta.legacyBest===1234 && old.meta.legacyStage===9,'구 기록은 지우지 않고 따로 보관한다',
     'legacy '+old.meta.legacyBest+'점 '+old.meta.legacyStage+'단계');
  ok(old.meta.ach.in1===1,'업적은 이관 대상이 아니다 (그대로 남는다)');

  // ② v0.7 세이브 — 판 번호가 찍혀 있으므로 절대 건드리면 안 된다
  const cur=boot({tuho_best:'5000', tuho_meta:JSON.stringify({v:7,bestStage:14,totalIn:80,ach:{}})}).A;
  cur.startGame('endless');
  ok(cur.best===5000 && cur.meta.bestStage===14,'v0.7 기록은 그대로 유지된다',
     'best='+cur.best+' bestStage='+cur.meta.bestStage);
  ok(!cur.meta.legacyBest,'v0.7 기록을 구 기록으로 넘기지 않는다');

  // ③ 새 설치 — 이관할 것이 없고, 1회차 기록이 2회차에 삼켜지지 않도록 도장이 찍힌다
  const fresh=boot({});
  fresh.A.startGame('endless');
  ok(fresh.A.meta.v===7,'새 설치에도 세이브 판 번호가 찍힌다','v='+fresh.A.meta.v);
  ok(!fresh.A.meta.legacyBest && !fresh.A.meta.legacyStage,'새 설치에는 구 기록이 생기지 않는다');
  // 1회차 기록을 만들고 앱을 다시 켜서 시작을 누른다 — 이게 실제로 났던 버그다
  fresh.A.stage=11; fresh.A.score=11438; fresh.A.gameOver();
  const again=boot(fresh.store).A;
  again.startGame('endless');
  ok(again.best===11438,'1회차 기록이 2회차 시작에서 살아남는다 (0 으로 초기화되지 않는다)',
     'best='+again.best);
  ok(!again.meta.legacyBest,'1회차 기록이 v0.6 기록으로 넘어가지 않는다',
     'legacyBest='+again.meta.legacyBest);
}

hdr('8c. 변주 4종 — 조준을 가리는 것은 뺐다');
{
  // 밤·안개를 뺀 이유: 고도가 오르면 하늘이 저절로 밤이 되므로 밤은 중복이고,
  // 안개(조준선 단축)는 '궤적을 보며 빚는' 새 조작과 정면으로 충돌한다.
  const seen={};
  let broke=null;
  for(let i=0;i<400;i++){
    A.stage=4+(i%26); A.setupStage();
    if(A.mod.pick) seen[A.mod.pick.id]=(seen[A.mod.pick.id]||0)+1;
    if(A.mod.pick2) seen[A.mod.pick2.id]=(seen[A.mod.pick2.id]||0)+1;
    if(!(A.pot.mouth>8 && A.pot.earW>2 && isFinite(A.pot.x) && A.aLo<A.aHi)) { broke=A.stage; break; }
  }
  console.log('  등장 분포 '+JSON.stringify(seen));
  ok(broke===null,'모든 변주 조합에서 형상·조준 범위가 유효', broke?broke+'층 붕괴':'');
  ok(Object.keys(seen).length===4,'변주가 정확히 4종', Object.keys(seen).join(','));
  ok(!seen.night && !seen.fog,'조준을 가리는 변주(밤·안개)가 없다');
  // 15층 이상 2중 적용이 4종으로도 성립하는가
  let dbl=0; for(let i=0;i<60;i++){ A.stage=15+(i%10); A.setupStage(); if(A.mod.pick2) dbl++; }
  ok(dbl>=50,'15층 이상에서 변주가 2중으로 붙는다', dbl+'/60');
  // 변주가 손감각까지 건드리면 안 된다. 중력이나 속도 환산에 손대는 변주가 생기면
  // 층마다 같은 휘두름이 다른 속도가 되어 근육 기억이 무너진다(9b의 전제를 변주 쪽에서 지킨다).
  const probeV=[0.6,1.4,2.2].map(u=>u*H());
  plain(1); const baseV=probeV.map(v=>A.swipeToSpeed(v));
  let mdrift=0, mbad='';
  for(let s2=1;s2<=30;s2++){
    A.stage=s2; A.setupStage();
    probeV.forEach((v,i)=>{ const d=Math.abs(A.swipeToSpeed(v)/baseV[i]-1);
      if(d>mdrift){ mdrift=d; mbad=s2+'층 '+(A.mod.pick?A.mod.pick.id:'-'); } });
  }
  ok(mdrift<1e-9,'변주가 붙어도 같은 휘두름 = 같은 속도',
     mdrift>0 ? mbad+' 편차 '+(mdrift*100).toFixed(3)+'%' : '');
}

hdr('9b. 손감각 — 같은 휘두름은 항상 같은 던지기여야 한다');
{
  // 손으로 던지는 놀이의 전제: 매핑이 절대값이어야 근육 기억이 쌓인다.
  // 층마다 속도 환산이 달라지면 매 층 손감각이 초기화되어 '익히는 맛'이 사라진다.
  const probe=[0.5,1.0,1.6,2.2,2.9].map(u=>u*H());
  const byFloor={};
  for(const s2 of [1,10,20,30]){
    A.stage=s2; A.setupStage();
    byFloor[s2]=probe.map(v=>A.swipeToSpeed(v));
  }
  console.log('  휘두름(초당 화면높이) → 발사속도');
  for(const s2 of [1,30]) console.log(`   ${String(s2).padStart(2)}층  ${byFloor[s2].map(v=>v.toFixed(0)).join('  ')}`);
  let drift=0;
  for(const s2 of [10,20,30]) byFloor[s2].forEach((v,i)=>{ drift=Math.max(drift,Math.abs(v/byFloor[1][i]-1)); });
  ok(drift<1e-9,'층이 바뀌어도 같은 휘두름 = 같은 속도 (근육 기억이 유지된다)',
     '편차 '+(drift*100).toFixed(4)+'%');

  // 매핑이 단조롭고, 전 층의 필요 속도를 덮는가
  const mono=probe.every((v,i)=>i===0||A.swipeToSpeed(v)>A.swipeToSpeed(probe[i-1]));
  ok(mono,'세게 휘두를수록 멀리 간다 (단조 증가)');
  const lo=A.swipeToSpeed(0), hi=A.swipeToSpeed(H()*4);
  let need=[1e9,0];
  for(let s2=1;s2<=30;s2++){
    A.stage=s2; A.setupStage();
    for(let a=A.aLo;a<=A.aHi;a++){ const v=A.solveSpeed(A.spanOf(),A.riseOf(),a*Math.PI/180);
      if(v==null) continue; need[0]=Math.min(need[0],v); need[1]=Math.max(need[1],v); }
  }
  console.log(`  매핑 범위 ${lo.toFixed(0)}~${hi.toFixed(0)} / 전 층 필요 ${need[0].toFixed(0)}~${need[1].toFixed(0)} px/s`);
  ok(lo<=need[0] && hi>=need[1],'손 범위 안에 모든 층의 필요 속도가 들어온다');
  const band=[(need[0]-lo)/(hi-lo),(need[1]-lo)/(hi-lo)];
  console.log('  실제로 쓰는 휘두름 구간 '+(band[0]*100).toFixed(0)+'% ~ '+(band[1]*100).toFixed(0)+'%');
  ok(band[1]-band[0]>=0.45,'손의 해상도를 충분히 쓴다 (유효 구간 45% 이상)',((band[1]-band[0])*100).toFixed(0)+'%');
  ok(band[1]<=0.92,'최대로 휘두르지 않아도 가장 먼 층에 닿는다',(band[1]*100).toFixed(0)+'%');

  // 옛 입력 모델(당겼다 놓기 + 예측 궤적)의 잔재가 되살아나지 않았는가.
  // 문구만 고치고 함수를 남겨 두면 다음 사람이 그걸 다시 부른다. 실제로 previewFrac·
  // powerSpeed 가 조작이 바뀐 뒤로도 오래 남아, 아무도 안 쓰는 값을 재는 검사까지 달고 있었다.
  const src=require('fs').readFileSync(HTML,'utf8');
  const 잔재=[['previewFrac','조준선 길이 비율'],['powerSpeed','파워 게이지 속도']]
    .filter(([f])=>new RegExp('\\b'+f+'\\b').test(src));
  ok(잔재.length===0,'옛 입력 모델(당겼다 놓기)의 함수가 남아 있지 않다',
     잔재.map(([f,d])=>f+'('+d+')').join(', '));
  // 조준 단계의 렌더는 '지금 손이 지나간 자리'만 그린다 — 미래 궤적을 적분하면 안 된다
  const aimFn=src.slice(src.indexOf('function drawAimGuides('));
  const aimBody=aimFn.slice(0, aimFn.indexOf('\nfunction '));
  ok(/drawAimGuides/.test(src) && aimBody.length>200,'조준 렌더 본문을 찾았다', aimBody.length+'자');
  ok(!/simArc\w*\(/.test(aimBody.replace(/demoShot\(\)/g,'')),
     '조준 단계에 예측 궤적을 적분하지 않는다 (시범 한 발만 예외)',
     (aimBody.match(/simArc\w*\([^)]*\)/g)||[]).join(', '));
}

hdr('9c. 교정 루프 — 틀린 만큼을 알려주는가');
{
  // 손감각 게임은 '던진다 → 얼마나 틀렸는지 안다 → 고친다' 가 전부다.
  // 떨어진 자리만으로는 "얼마나 더 세게"가 안 잡히므로 필요했던 세기를 계산해 보여준다.
  A.state='start'; A.stage=6; A.setupStage(); A.wind=0; A.newArrow();
  const mid=Math.round((A.aLo+A.aHi)/2);
  const ideal=A.idealPower();
  let rows=[];
  for(const err of [-0.25,-0.10,0.10,0.25]){
    A.newArrow(); A.setAim(mid, Math.max(0,Math.min(1,ideal+err)));
    A.launch();
    let t=0; while(A.state==='fly'&&t<8){ A.update(1/120); t+=1/120; }
    rows.push({err, thrown:A.aimPow, need:A.needPow, zone:A.lastZone});
  }
  for(const r of rows)
    console.log(`  오차 ${r.err>0?'+':''}${(r.err*100).toFixed(0)}%  던짐 ${(r.thrown*100).toFixed(0)}%  필요 ${r.need<0?'-':(r.need*100).toFixed(0)+'%'}  ${r.zone||'빗나감'}`);
  const miss=rows.filter(r=>!r.zone);
  ok(miss.length>0,'일부러 틀린 발이 실제로 빗나간다', miss.length+'/'+rows.length);
  ok(miss.every(r=>r.need>=0),'빗나간 발마다 필요했던 세기가 계산된다');
  // 약하게 던졌으면 필요 세기가 더 커야 하고, 세게 던졌으면 더 작아야 한다
  const dirOK=miss.every(r=>(r.err<0) ? r.need>r.thrown : r.need<r.thrown);
  ok(dirOK,'부족/과다 방향이 맞다 (약하게 던지면 "더 세게"를 가리킨다)');
}

hdr('9. 재구성 목표 — 행위 밀도와 조준 가능성');
{
  // ① 강제 대기가 사라졌는가: 조준 상태에서 시간이 흘러도 각도/힘이 저절로 움직이면 안 된다
  A.state='start'; A.stage=4; A.setupStage(); A.newArrow();
  A.setAim(70,0.5);
  const a0=A.angle, p0=A.aimPow;
  for(let i=0;i<60;i++) A.update(1/60);        // 1초 경과
  ok(A.angle===a0 && A.aimPow===p0,'조준 중 강제 스윕이 없다 (언제든 쏠 수 있다)',
     `각도 ${a0}→${A.angle}, 힘 ${p0}→${A.aimPow}`);

  // ② 한 층 소요 시간 — 즉시 쏘는 플레이어 기준
  // 변주가 없는 3층으로 고정한다 (4층부터는 무작위 변주가 붙어 측정이 흔들린다).
  // 게임오버로 빠지면 루프가 헛도므로 상태로도 탈출한다.
  A.state='start'; A.stage=3; A.setupStage(); A.newArrow();
  let t=0, shots=0;
  while(A.stage===3 && A.state!=='over' && shots<8 && t<30){
    if(A.state==='aim'){ A.setAim(Math.round((A.aLo+A.aHi)/2), A.idealPower()||0.5); A.launch(); shots++; }
    A.update(1/60); t+=1/60;
  }
  const cleared=A.stage>3;
  console.log(`  한 층 통과까지 ${t.toFixed(1)}초 / ${shots}발 ${cleared?'(통과)':'(미통과)'} — 이전 구조 약 18초`);
  ok(cleared,'자동 플레이가 한 층을 통과한다');
  ok(t<=12,'한 층이 12초 안에 끝난다', t.toFixed(1)+'초');

  // ③ 구역을 노려서 맞힐 수 있는가 — 재구성의 핵심. 2탭 시절엔 불가능했다.
  function aimAtX(tx){
    const d=Math.abs(tx-A.originX()), rise=A.originY()-A.pot.rimY;
    for(let a=A.aLo;a<=A.aHi;a++){
      const v=A.solveSpeed(d,rise,a*Math.PI/180); if(v==null) continue;
      const p=(v-A.vLo)/(A.vHi-A.vLo); if(p<0||p>1) continue;
      return {a,p};
    }
    return null;
  }
  let earHit=0, earTry=0, center=0;
  for(let s2=2;s2<=9;s2++){
    plain(s2); A.newArrow();
    const side=A.dir()>0?1:-1;
    const sol=aimAtX(A.pot.baseX + side*A.pot.earOff);
    if(!sol) continue;
    earTry++;
    A.setAim(sol.a,sol.p); A.launch();
    let tt=0; while(A.state==='fly'&&tt<8){ A.update(1/120); tt+=1/120; }
    const last=A.lastZone;
    if(last==='ear') earHit++; else if(last==='gwan'||last==='in') center++;
  }
  console.log(`  귀를 겨냥한 ${earTry}발 → 귀 ${earHit}발, 중앙 ${center}발`);
  // 기준을 50% → 60% 로 올렸다. 50% 는 입구를 좁혔을 때 4~5/8 로 임계선에 딱 걸려서,
  // 귀가 사실상 안 맞게 된 회귀를 통과시켰다. 변주를 끈 뒤로는 값이 흔들리지 않는다.
  ok(earTry>0 && earHit>=Math.ceil(earTry*0.6),'귀를 노리면 60% 이상 귀에 들어간다 (구역이 표적이 됨)',
     earHit+'/'+earTry);
}

hdr('11. 난이도 램프 — 오를수록 정말 어려워지는가');
{
  // 이 검사가 없어서 "18층부터 난이도가 멈춤" 을 눈으로 못 봤다. 체감 난이도는 사거리나
  // 입구폭이 아니라 **손 오차 허용폭**(휘두름 세기를 몇 % 틀려도 들어가는가)이다. 그걸 직접 잰다.
  const sc=Math.sqrt(A.gravity()*W()), vOf=p=>sc*(0.96+p*0.72);
  function shoot(s,a,v){
    plain(s); A.newArrow();
    A.setAim(a,(v-A.vLo)/(A.vHi-A.vLo)); A.launch();
    let t=0; while(A.state==='fly'&&t<8){ A.update(1/120); t+=1/120; }
    return A.lastZone||null;
  }
  const rows=[];
  for(const s of [1,5,12,20,30]){
    plain(s); A.newArrow();
    const a=Math.round((A.aLo+A.aHi)/2);
    const v0=A.solveSpeed(A.spanOf(),A.riseOf(),a*Math.PI/180);
    if(v0==null) continue;
    const p0=A.speedToPow(v0);
    let lo=p0, hi=p0;
    for(let d=0.005; d<=0.40; d+=0.005){
      if(p0-d>=0 && shoot(s,a,vOf(p0-d))) lo=p0-d;
      if(p0+d<=1 && shoot(s,a,vOf(p0+d))) hi=p0+d;
    }
    rows.push({s,p0,width:hi-lo,mouth:A.pot.mouth,ear:A.pot.earW});
  }
  for(const r of rows)
    console.log(`  ${String(r.s).padStart(2)}층  필요세기 ${(r.p0*100).toFixed(0).padStart(2)}%  허용폭 ${(r.width*100).toFixed(1).padStart(4)}%  입구 ${r.mouth.toFixed(0).padStart(2)}px  귀 ${r.ear.toFixed(1)}px`);
  const f=rows[0], l=rows[rows.length-1];
  const ramp=f.width/l.width;
  const span=(l.p0-f.p0)*100;
  console.log(`  램프 ${ramp.toFixed(1)}배 · 필요세기 ${(f.p0*100).toFixed(0)}%~${(l.p0*100).toFixed(0)}% (${span.toFixed(0)}포인트)`);
  ok(rows.length===5,'모든 표본 층에 해가 있다');
  ok(rows.every((r,i)=>i===0||r.width<=rows[i-1].width+0.005),'허용폭이 층마다 줄어든다 (난이도가 단조 증가)');
  ok(ramp>=2.5,'1층 → 30층 허용폭이 2.5배 이상 좁아진다 (오를 이유가 있다)',ramp.toFixed(1)+'배');
  ok(span>=30,'층마다 다른 세기를 요구한다 (필요세기 폭 30포인트 이상)',span.toFixed(0)+'포인트');
  // 1층은 너그러워야 한다 — 시범 궤적을 보고 따라 던진 첫 발이 들어가야 한다
  ok(f.width>=0.15,'1층은 손 오차 15% 까지 받아준다 (첫 발이 들어간다)',(f.width*100).toFixed(1)+'%');
  ok(l.ear>=4,'30층에서도 귀가 4px 이상이다 (구역이 사라지지 않는다)',l.ear.toFixed(1)+'px');
}

hdr('10. 첫 층 시범 궤적 — 가르치는 선이 거짓말하면 안 된다');
{
  A.meta.totalIn=0;
  A.state='start'; A.stage=1; A.setupStage(); A.wind=0; A.newArrow();
  ok(A.demoOn(),'1층 첫 발에는 시범 궤적이 보인다');

  const d=A.demoShot();
  ok(d!=null,'시범 궤적이 계산된다');
  if(d){
    const last=d.pts[d.pts.length-1];
    console.log(`  각도 ${d.a.toFixed(0)}° 속도 ${d.v.toFixed(0)}px/s 세기 ${(d.pow*100).toFixed(0)}% 체공 ${d.flight.toFixed(2)}초 점 ${d.pts.length}개`);
    console.log(`  끝점 x=${last.x.toFixed(0)} (입구 ${A.pot.x.toFixed(0)}, 폭 ${A.pot.mouth.toFixed(0)}) y=${last.y.toFixed(0)} (입구면 ${A.pot.rimY.toFixed(0)})`);
    ok(Math.abs(last.x-A.pot.x) < A.pot.mouth*0.5,'점선이 입구 안에서 끝난다 (허공·몸통이 아니다)',
       Math.abs(last.x-A.pot.x).toFixed(1)+'px');
    ok(Math.abs(last.y-A.pot.rimY) < 14,'점선이 입구면 높이에서 끝난다');
    ok(d.pow>0.02 && d.pow<0.98,'시범 세기가 링에 그릴 수 있는 범위 안이다', (d.pow*100).toFixed(0)+'%');
    warn(d.flight>0.25 && d.flight<0.85,'유령 화살 체공이 읽히는 길이다 (0.25~0.85초)', d.flight.toFixed(2)+'초');

    // 핵심: 보여 준 그대로 던지면 정말 들어가는가. 안 들어가면 이 선은 거짓말이다.
    A.setAim(d.a, (d.v-A.vLo)/(A.vHi-A.vLo));
    console.log(`  시범대로 던짐 — 속도 ${A.aimSpeed.toFixed(0)}px/s (시범 ${d.v.toFixed(0)})`);
    ok(Math.abs(A.aimSpeed-d.v)<2,'시범 속도를 그대로 재현할 수 있다');
    A.launch();
    let t=0; while(A.state==='fly'&&t<8){ A.update(1/120); t+=1/120; }
    ok(A.lastZone==='gwan'||A.lastZone==='ear'||A.lastZone==='in',
       '시범대로 던지면 실제로 들어간다', A.lastZone||'빗나감');
  }

  // 한 발이라도 넣으면 그 층에서는 사라진다
  A.newArrow();
  ok(A.inCount>0 && !A.demoOn(),'첫 성공 뒤에는 사라진다', '적중 '+A.inCount+'발');

  // 2층부터는 안 나온다 — 1층 전용 온보딩이다
  A.state='start'; A.stage=2; A.setupStage(); A.newArrow();
  ok(!A.demoOn(),'2층에는 나오지 않는다');

  // 던지는 중/결과 중에는 안 그린다
  A.state='start'; A.stage=1; A.setupStage(); A.newArrow();
  A.state='fly'; ok(!A.demoOn(),'비행 중에는 그리지 않는다');
  A.state='result'; ok(!A.demoOn(),'결과 중에는 그리지 않는다');

  // 손감각이 생긴 플레이어에게는 다시 안 나온다
  A.meta.totalIn=8; A.state='start'; A.stage=1; A.setupStage(); A.newArrow();
  ok(!A.demoOn(),'누적 8발을 넣은 손에는 다시 나오지 않는다');
  A.meta.totalIn=0;
}

hdr('7. 렌더 스모크');
{
  let err=null,n=0;
  try{
    for(const s of [1,2,10,20]){
      A.stage=s; A.setupStage();
      for(const st of ['aim','power','fly','result','clear']){
        A.newArrow();
        if(st==='fly'||st==='result'){ A.setAim(A.angle,A.idealPower()||0.5); A.launch();
          for(let i=0;i<40&&A.state==='fly';i++)A.update(1/120); }
        A.state=st; A.render(); n++;
      }
    }
    // 시범 궤적 — 유령 화살이 궤적 위를 지나가는 모든 구간을 한 번씩 그려 본다
    A.meta.totalIn=0; A.state='start'; A.stage=1; A.setupStage(); A.newArrow();
    for(let i=0;i<60;i++){ A.demoT=i*0.02; A.render(); n++; }
  }catch(e){ err=e&&(e.message||String(e)); }
  console.log('  렌더 '+n+'회');
  ok(err===null,'모든 상태에서 렌더 예외 없음', err||'');
}

// ===== 아래는 라이브 전용 기능 검사 — 가로 시절 harness.js 에서 옮겨 왔다 =====
// 지오메트리/난이도 검사는 위 섹션들이 세로 등반 기준으로 다시 쓰여 있으므로 옮기지 않았다.
// 옮긴 것은 '입력 방식과 무관한 기능' 뿐이다: 광고 스위치, 유효 입구, 구역 판정,
// 구역 점수 서열, 일일 도전 재현성·기록, 공유 카드.

hdr('12. 광고 — 재개 상태와 실광고 오클릭 방지');
{
  // 2026-12-02 로 AdMob 정지가 끝나 12-04 에 재개했다. 이제 막아야 하는 위험이 뒤집혔다.
  // 전에는 "광고가 새어 나가는 것" 이었고, 지금은 ① 모르게 다시 꺼져 수익이 0 이 되는 것
  // ② 테스트 빌드가 실유닛을 때려 계정이 또 정지되는 것(2026-11-02 에 실제로 겪었다) 이다.
  ok(A.ADS_ENABLED===true,'ADS_ENABLED=true — 광고 재개 상태','ADS_ENABLED='+A.ADS_ENABLED);

  // 하네스 navigator 에는 MSAdsTest 가 없다 = 프로덕션 빌드와 같은 경로
  ok(A.AD_BANNER && A.AD_INTER && A.AD_REWARD,'프로덕션 경로에서 세 광고 ID가 모두 채워진다',
     `banner=${A.AD_BANNER?'O':'X'} inter=${A.AD_INTER?'O':'X'} reward=${A.AD_REWARD?'O':'X'}`);
  const real=[A.AD_BANNER,A.AD_INTER,A.AD_REWARD].filter(x=>/^ca-app-pub-9017259597860535\//.test(x));
  ok(real.length===3,'프로덕션에서는 실유닛이 선택된다 (테스트 유닛이 아님)',real.length+'/3');

  // 계정 정지의 원인이었던 것 — 테스트 트랙 빌드가 실유닛을 쓰면 안 된다.
  // AD_USE_TEST 가 UA 기반이어야 테스터 클릭이 구글 테스트 유닛으로 빠진다.
  ok(/const AD_USE_TEST\s*=\s*typeof navigator[^;]*MSAdsTest/.test(src),
     '테스트 트랙 빌드는 UA(MSAdsTest)로 갈라져 구글 테스트 유닛을 쓴다');
  ok(!/const AD_USE_TEST\s*=\s*(true|false)\s*;/.test(src),
     'AD_USE_TEST 가 하드코딩되어 있지 않다 (수동 플래그는 깜빡하면 사고가 난다)');

  // 리워드 버튼이 먹통이 되면 안 된다 — 플러그인이 없는 웹에서도 보상은 지급돼야 한다
  ok(/if\(!AD_REWARD\|\|!A\)\s*return true/.test(src),
     '플러그인이 없으면 광고 없이 보상이 지급된다 (웹에서 버튼이 죽지 않는다)');
  // 스위치를 끄면 SDK 초기화까지 건너뛰는 경로는 그대로 남아 있어야 한다
  ok(/if\(!ADS_ENABLED\)\s*return;\s*const A=admob\(\)/.test(src),
     '다시 꺼야 할 때 SDK 초기화까지 건너뛰는 경로가 살아 있다');

  // 배너 오클릭 방지 — 계정 정지의 실제 원인이었던 경로다.
  // 네이티브 배너가 웹뷰 위에 얹혀 하단 터치를 가져가는데, 이 게임은 화면 아무 데나
  // 휙 긋는 조작이라 하단에서 손짓을 시작하면 그대로 광고 클릭이 된다.
  A.bannerShown=false;
  ok(A.bottomRes()===0 && !A.inBannerZone(H()-1),
     '배너가 없으면(웹) 막히는 구간이 없다');
  A.bannerShown=true;
  const r=A.bottomRes(), hh=H();
  ok(r===64,'배너 높이 64px 를 쓴다',r+'px');
  ok(A.inBannerZone(hh-1) && A.inBannerZone(hh-r+1),'배너 띠 안은 막힌다');
  ok(!A.inBannerZone(hh-r) && !A.inBannerZone(hh-r-1),'배너 띠 바로 위는 안 막힌다',
     'y='+(hh-r)+' 통과');
  ok(!A.inBannerZone(0) && !A.inBannerZone(hh/2),'화면 위쪽은 영향 없다');
  // 막히는 구간에 게임 요소가 들어가 있으면 안 된다 (조작 자체가 불가능해진다)
  ok(!A.inBannerZone(A.padY()),'발사대가 막히는 구간 밖이다','발사대 y='+A.padY().toFixed(0)+' / 경계 '+(hh-r));
  ok(/if\(inBannerZone\(ptr\(e\)\.y\)\)\s*return;/.test(src),
     'pointerdown 이 배너 띠에서 시작하는 손짓을 받지 않는다');

  // 배너 높이는 화면 폭에 따라 다르다 — 폰 50~60dp, 태블릿(600dp↑) 90dp.
  // 64 로 고정해 뒀더니 태블릿에서 26px 이 살아 있는 캔버스로 남아 오클릭 경로가 됐다.
  ok(A.bottomRes()===64,'폰 폭에서는 64px 를 비운다',A.bottomRes()+'px');
  const tab=boot({},768,1024); tab.A.bannerShown=true;
  ok(tab.A.bottomRes()===94,'태블릿 폭(768)에서는 94px 를 비운다',tab.A.bottomRes()+'px');
  ok(tab.A.inBannerZone(1024-90) && !tab.A.inBannerZone(1024-95),
     '태블릿에서도 실제 배너(90dp) 전체가 막힌다');
  A.bannerShown=false;

  // ── 배너 생명주기 — 플레이 중엔 내리고, 두 번째부터는 resumeBanner ──
  // 가짜 플러그인이 @capacitor-community/admob 의 자바 동작을 그대로 흉내낸다:
  // hideBanner 는 GONE, 그 뒤 showBanner 는 VISIBLE 로 안 되돌리고 resolve 도 안 한다.
  // 그래서 "두 번째에 showBanner 를 쓰면 배너가 영영 안 보인다" 가 그대로 재현된다.
  function fakeAdMob(){
    const st={calls:[], visible:false, created:false};
    st.plugin={
      initialize:async()=>{},
      showBanner:async()=>{ st.calls.push('show');
        if(st.created) return new Promise(()=>{});      // 자바: VISIBLE 로 안 돌리고 resolve 도 안 함
        st.created=true; st.visible=true; },
      hideBanner:async()=>{ st.calls.push('hide'); st.visible=false; },
      resumeBanner:async()=>{ st.calls.push('resume'); st.visible=true; },
      prepareInterstitial:async()=>{}, showInterstitial:async()=>{},
    };
    return st;
  }
  const g=boot({}), B=g.A, fx=fakeAdMob();
  g.sandbox.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{AdMob:fx.plugin}};

  B.showBanner();                     // 앱 시작 = 첫 화면
  ok(fx.visible,'첫 화면에서 배너가 보인다');
  B.startGame();                      // 플레이 진입
  ok(!fx.visible,'플레이 중에는 배너가 내려간다');
  ok(B.bottomRes()===0 && !B.inBannerZone(800),'내려가 있는 동안은 하단 터치가 막히지 않는다');
  B.gameOver();                       // 결과 화면
  ok(fx.visible,'결과 화면에서 다시 보인다');
  ok(fx.calls.join('>')==='show>hide>resume',
     '두 번째는 resumeBanner 로 올린다 (showBanner 면 영영 안 보인다)', fx.calls.join(' > '));
  B.startGame(); B.gameOver(); B.startGame(); B.gameOver();
  ok(fx.visible,'여러 판을 돌려도 계속 다시 보인다', fx.calls.join(' > '));
  ok(fx.calls.filter(c=>c==='show').length===1,'showBanner 는 처음 한 번만 부른다',
     'show '+fx.calls.filter(c=>c==='show').length+'회');

  // 앱 시작 경주 — initialize 가 풀리기 전에 '시작'을 누르면, 풀리는 순간
  // showBanner 가 플레이 중에 배너를 올려 버린다. 부르는 쪽이 아니라
  // showBanner 안에서 막아야 한다(호출 경로가 늘어나도 한 군데만 보면 된다).
  const g3=boot({}), B3=g3.A, fx3=fakeAdMob();
  g3.sandbox.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{AdMob:fx3.plugin}};
  B3.startGame();                      // 초기화가 아직 안 끝난 사이에 플레이 시작
  B3.showBanner();                     // 뒤늦게 풀린 initialize 가 부르는 상황
  ok(!fx3.visible,'플레이 중에 뒤늦게 불려도 배너가 올라오지 않는다', 'calls=['+fx3.calls.join(',')+']');
  B3.gameOver();
  ok(fx3.visible,'결과 화면에서는 정상적으로 올라온다');

  // 실패하면 다음 결과 화면에서 다시 붙여 본다 — 재시도가 없으면 그 세션 수익이 0 이다
  const g2=boot({}), B2=g2.A, fx2=fakeAdMob();
  // 동기로 던지게 한다. async 로 던지면 거절이 마이크로태스크로 밀려 동기 검사에
  // 안 잡힌다 — 게임의 try/catch 가 타는 경로는 둘 다 같다.
  fx2.plugin.showBanner=()=>{ fx2.calls.push('show'); throw new Error('no fill'); };
  g2.sandbox.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{AdMob:fx2.plugin}};
  B2.showBanner();
  ok(!fx2.visible && B2.bannerShown===false,'배너 로드 실패가 상태에 반영된다');
  B2.startGame(); B2.gameOver();
  ok(fx2.calls.filter(c=>c==='show').length>=2,'실패해도 결과 화면마다 다시 시도한다',
     'show '+fx2.calls.filter(c=>c==='show').length+'회');
}


hdr('13. 유효 입구 — 진입각이 얕으면 좁아져야 함');
A.stage=8; A.setupStage();
const wSteep=A.mouthWindow(Math.tan(70*Math.PI/180));
const wFlat =A.mouthWindow(Math.tan(35*Math.PI/180));
console.log('  입구 '+A.pot.mouth.toFixed(1)+'px · 진입70° 유효 '+wSteep.toFixed(1)+'px · 진입35° 유효 '+wFlat.toFixed(1)+'px');
ok(wSteep>wFlat,'급강하가 더 넓은 유효 입구를 가진다');
ok(wFlat>0,'얕은 진입에도 유효 입구가 0 이하로 붕괴하지 않는다');
ok(wSteep<=A.pot.mouth,'유효 입구는 실제 입구보다 넓지 않다');

hdr('14. 구역 판정 (중앙/관/한끗/턱/귀)');
const tan=1.3, p=A.pot;
const win=A.mouthWindow(tan), ew=A.earWindow(tan);
const probe=e=>{ const r=A.judge(p.x+e,tan); return r?r.z:'pass'; };
console.log(`  입구 ${p.mouth.toFixed(1)} 유효 ${win.toFixed(1)} · 귀 폭 ${p.earW.toFixed(1)} 유효 ${ew.toFixed(1)} 오프셋 ${p.earOff.toFixed(1)}`);
ok(probe(0)==='gwan','정중앙 = 관(貫)','→'+probe(0));
ok(probe(win*0.35)==='in','중앙권 = 들어감','→'+probe(win*0.35));
ok(probe(win/2+1.2)==='teeter','유효 입구 바로 밖 = 한 끗','→'+probe(win/2+1.2));
ok(probe(p.earOff)==='ear','귀 중심 = 귀','→'+probe(p.earOff));
ok(probe(-p.earOff)==='ear','왼쪽 귀도 판정','→'+probe(-p.earOff));
ok(A.judge(p.x-p.earOff,tan).side===-1,'귀 좌우 구분');
ok(probe((win/2+p.mouth/2)/2+2)==='rim','입구와 귀 사이 = 턱(튕김)','→'+probe((win/2+p.mouth/2)/2+2));
ok(probe(p.earOff+p.earW/2+8)==='pass','귀 바깥은 입구면 통과(몸통/땅 판정으로)','→'+probe(p.earOff+p.earW/2+8));
// 구역 경계가 단조롭게 바뀌는지 스캔
let seq=[],prev=null;
for(let e=0;e<=p.earOff+p.earW/2+14;e+=0.5){ const z=probe(e); if(z!==prev){seq.push(z);prev=z;} }
console.log('  구역 순서: '+seq.join(' → '));
ok(seq[0]==='gwan'&&seq[seq.length-1]==='pass','구역이 중심→외곽 순서로 배치');
ok(seq.filter(z=>z==='ear').length===1,'귀 구역이 한 번만 등장(구멍이 쪼개지지 않음)');


hdr('15. 구역별 점수 서열 (관 > 귀 > 들어감)');
function scoreOf(z){ // 같은 조건에서 구역만 바꿔 1발 점수 비교
  A.startGame(); A.stage=5; A.setupStage(); A.newArrow();
  const before=A.score; const tan=1.4;
  const e = z==='gwan'?0 : z==='ear'?A.pot.earOff : A.mouthWindow(tan)*0.4;
  const r=A.judge(A.pot.x+e,tan);
  if(!r||r.z!==z) return null;
  return {z:r.z, mul:A.ZONE[r.z].mul};
}
const sg=scoreOf('gwan'), se=scoreOf('ear'), si=scoreOf('in');
console.log('  배수: 관 '+(sg&&sg.mul)+' / 귀 '+(se&&se.mul)+' / 들어감 '+(si&&si.mul));
ok(sg&&se&&si,'세 구역 모두 판정됨');
ok(sg.mul>se.mul && se.mul>si.mul,'관 > 귀 > 들어감 서열 성립 (좁은 표적일수록 고득점)');


hdr('16. 일일 도전 — 같은 날이면 누구나 같은 판');
/** 한 판을 처음부터 n단계까지 진행하며 (바람, 변주) 를 기록 */
function stageSeq(m,n){
  A.startGame(m);
  const out=[];
  for(let i=0;i<n;i++){
    out.push(Math.round(A.wind*100)/100+'|'+(A.mod.pick?.id||'-')+'|'+(A.mod.pick2?.id||'-'));
    A.nextStage();
  }
  return out;
}
const d=A.todayKey();
const run1=stageSeq('daily',25), run2=stageSeq('daily',25);
ok(run1.join()===run2.join(),'같은 날 두 번 플레이 → 25단계까지 완전히 동일한 판',
   run1.slice(0,3).join(' , '));
ok(new Set(run1).size>15,'단계마다 판이 다르다(시드가 고정값을 뱉지 않음)', new Set(run1).size+'/25');

// 날짜가 바뀌면 다른 판
A.rngState=A.seedFrom('tuho-2026-01-01'); A.mode='daily';
const seqA=[]; A.stage=1; for(let i=0;i<12;i++){ A.setupStage(); seqA.push(Math.round(A.wind*100)/100+'|'+(A.mod.pick?.id||'-')); A.stage=i+2; }
A.rngState=A.seedFrom('tuho-2026-01-02'); A.mode='daily';
const seqB=[]; A.stage=1; for(let i=0;i<12;i++){ A.setupStage(); seqB.push(Math.round(A.wind*100)/100+'|'+(A.mod.pick?.id||'-')); A.stage=i+2; }
ok(seqA.join()!==seqB.join(),'다른 날짜 → 다른 판');
console.log('  1/1: '+seqA.slice(2,5).join(' , '));
console.log('  1/2: '+seqB.slice(2,5).join(' , '));

// 일반 모드는 매판 달라야 한다
const e1=stageSeq('endless',14), e2=stageSeq('endless',14);
ok(e1.join()!==e2.join(),'일반 모드는 매번 다른 판 (시드 고정이 새어나오지 않음)');


hdr('17. 일일 도전 기록 / 연속일');
const D=A.daily;
D.date=''; D.best=0; D.stage=1; D.plays=0; D.streak=0; D.last='';
A.startGame('daily');
ok(D.date===d && D.plays===1,'오늘 첫 판 → 오늘 기록이 열리고 시도 1회','date='+D.date+' plays='+D.plays);
ok(D.streak===1,'연속일 1일차로 시작','streak='+D.streak);
A.startGame('daily');
ok(D.plays===2 && D.streak===1,'같은 날 재도전 → 시도만 증가, 연속일 유지','plays='+D.plays+' streak='+D.streak);

// 어제 플레이했으면 연속일 +1
D.date=A.prevKey(d); D.last=A.prevKey(d); D.streak=4; D.plays=9; D.best=999;
A.startGame('daily');
ok(D.streak===5,'어제 플레이 → 연속일 +1','streak='+D.streak);
ok(D.best===0 && D.plays===1,'날짜가 바뀌면 오늘 기록은 0부터','best='+D.best+' plays='+D.plays);

// 이틀 비우면 연속 끊김
D.date='2026-01-01'; D.last='2026-01-01'; D.streak=7;
A.startGame('daily');
ok(D.streak===1,'이틀 이상 비우면 연속일 초기화','streak='+D.streak);

// 기록은 갱신될 때만 올라간다 + 이어하기는 막혀야 한다
A.startGame('daily'); A.stage=7; A.score=500; A.gameOver();
ok(D.best===500 && D.stage===7,'첫 판 점수가 오늘 기록이 된다','best='+D.best+' stage='+D.stage);
ok(els.continueBtn.style.display==='none','일일 도전에서는 광고 이어하기가 숨겨진다(판이 같아야 비교 가능)');
ok(els.shareBtn.style.display==='block','일일 도전 결과에 공유 버튼이 뜬다');

A.startGame('daily'); A.stage=3; A.score=200; A.gameOver();
ok(D.best===500 && D.stage===7,'더 낮은 점수는 기록을 덮지 않는다','best='+D.best+' stage='+D.stage);
A.startGame('daily'); A.stage=11; A.score=900; A.gameOver();
ok(D.best===900 && D.stage===11,'더 높은 점수는 기록을 갱신한다','best='+D.best+' stage='+D.stage);

A.startGame('endless'); A.score=50; A.gameOver();
ok(els.continueBtn.style.display==='block','일반 모드에서는 이어하기가 보인다');
ok(els.shareBtn.style.display==='block','공유 버튼은 두 모드 모두에서 보인다');
ok(D.best===900,'일반 모드 점수는 일일 기록을 건드리지 않는다','best='+D.best);

A.startGame('daily'); A.stage=11; A.score=900; A.gameOver();
const st=A.shareText();
// 세로 등반으로 넘어와 단위가 '단계' → '층' 으로 바뀌었다
ok(st.includes('오늘의 도전')&&st.includes('900')&&st.includes('11층'),'일일 도전 공유 문구에 날짜·점수·층','"'+st.replace(/\n/g,' / ')+'"');
A.startGame('endless'); A.stage=6; A.score=120;
const st2=A.shareText();
ok(!st2.includes('오늘의 도전')&&st2.includes('120'),'일반 모드 공유 문구는 날짜를 쓰지 않는다','"'+st2.replace(/\n/g,' / ')+'"');


hdr('18. 공유 이미지 카드');
// 구역별 적중이 쌓이는가
A.startGame('daily'); A.stage=5; A.setupStage(); A.newArrow();
const R=A.runStats;
ok(R.gwan===0&&R.ear===0&&R.teeter===0&&R.in===0,'판이 시작되면 구역 집계가 0부터');
for(const z of ['gwan','in','ear','teeter','gwan']){ A.state='fly'; A.finishIn(z,A.pot.x,1.4); }
ok(R.gwan===2&&R.in===1&&R.ear===1&&R.teeter===1,'적중할 때마다 구역별로 집계된다',JSON.stringify(R));

let cardErr=null, card=null;
try{ card=A.makeCard(); }catch(e){ cardErr=e&&(e.message||String(e)); }
ok(cardErr===null,'공유 카드가 예외 없이 그려진다', cardErr||'');
ok(card&&card.width===1080&&card.height===1350,'카드 크기 1080×1350 (4:5)', card?card.width+'×'+card.height:'(없음)');

// 카드 레이아웃 실측 — 스텁 ctx 가 그리기 호출을 기록하게 해 글자 위치를 검사한다.
// (픽셀 렌더는 못 하지만 캔버스 밖으로 나가거나 항아리와 겹치는 건 잡힌다)
function recordCard(){
  const calls=[];
  const recCtx=()=>{ const st={font:'',textAlign:'left'}; return new Proxy(st,{
    get(t,k){
      if(k==='createLinearGradient'||k==='createRadialGradient') return ()=>({addColorStop:noop});
      // font 는 "900 62px ..." 형태라 parseInt 로 뽑으면 두께(900)가 나온다 → px 를 집어서 쓴다
      const px=()=>{ const m=/(\d+)px/.exec(t.font||''); return m?+m[1]:30; };
      if(k==='measureText') return s=>({width:String(s).length*px()*0.6});
      if(k==='fillText') return (s,x,y)=>calls.push({s:String(s),x,y,size:px(),align:t.textAlign});
      if(k in t) return t[k];
      return noop;
    }, set(t,k,v){ t[k]=v; return true; } }); };
  const prev=sandbox.document.createElement;
  sandbox.document.createElement=tag=>({tag,width:0,height:0,style:{},getContext:recCtx,
    toBlob:cb=>cb({}),click:noop,select:noop,remove:noop,appendChild:noop});
  try{ A.makeCard(); } finally { sandbox.document.createElement=prev; }
  return calls;
}
A.startGame('daily'); A.stage=9; A.score=777;
for(const z of ['gwan','ear','in']) { A.state='fly'; A.finishIn(z,A.pot.x,1.4); }   // finishIn 은 점수를 더한다
A.gameOver();
const shownScore=A.daily.best;           // 일일 도전 카드는 '오늘 최고'를 보여준다
const texts=recordCard();
console.log('  카드 글자 '+texts.length+'개: '+texts.map(t=>`"${t.s}"@${Math.round(t.y)}`).join(' '));
const CW=1080, CH=1350;
const outOfFrame=texts.filter(t=>{ const w=t.s.length*t.size*0.6, L=t.align==='center'?t.x-w/2:t.x;
  return t.y<0||t.y>CH||L<0||L+w>CW; });
ok(outOfFrame.length===0,'모든 글자가 카드 안에 들어온다', outOfFrame.map(t=>'"'+t.s+'"').join(',')||'');
// 항아리 + 꽂힌 화살이 차지하는 띠(565~945)에는 글자가 없어야 한다
const overlap=texts.filter(t=>t.y>565&&t.y<945);
ok(overlap.length===0,'글자가 항아리/화살과 겹치지 않는다', overlap.map(t=>'"'+t.s+'"@'+t.y).join(',')||'');
const joined=texts.map(t=>t.s).join(' | ');
ok(joined.includes('모두의 화살촉'),'카드에 게임 이름이 들어간다');
ok(joined.includes(shownScore.toLocaleString()),'카드에 점수가 들어간다','기대 '+shownScore.toLocaleString());
ok(joined.includes('9층'),'카드에 도달 층이 들어간다');
ok(joined.includes('오늘의 도전'),'일일 도전 카드에 모드 표기');
ok(joined.includes('오늘 최고'),'큰 숫자가 무엇인지 라벨이 붙는다');
ok(/관 1/.test(joined)&&/귀 1/.test(joined),'카드에 구역별 적중이 들어간다', joined);
ok(texts.some(t=>t.s.includes('tuho.html')&&t.y>CH-120),'카드 하단에 접속 주소');

// 판을 새로 시작하면 집계가 리셋되어야 한다 (이전 판 기록이 카드에 새지 않도록)
A.startGame('endless');
ok(A.runStats.gwan===0&&A.runStats.in===0,'새 판 시작 시 구역 집계 초기화',JSON.stringify(A.runStats));
let cardErr2=null; try{ A.makeCard(); }catch(e){ cardErr2=e&&(e.message||String(e)); }
ok(cardErr2===null,'일반 모드에서도 카드가 그려진다', cardErr2||'');


hdr('19. 보상 계층 — 왜 계속 던지고 싶은가');
{
  // ① 이정표가 5층마다 있고 다음 목표가 늘 계산된다
  console.log('  이정표: '+A.MARKS.map(m=>m.s+'층 '+m.t).join(' · '));
  ok(A.MARKS.length>=6 && A.MARKS.every((m,i)=>m.s===(i+1)*5),'이정표가 5층마다 놓여 있다');
  ok(A.nextMark(1).s===5 && A.nextMark(5).s===10 && A.nextMark(12).s===15,'다음 이정표가 올바르게 계산된다');
  ok(A.nextMark(30)===null,'마지막 이정표를 넘으면 다음이 없다');
  ok(A.markAt(10)!==null && A.markAt(11)===null,'이정표 층에서만 도달 판정');

  // ② 이정표에 도달하면 점수와 기록이 남는다
  A.startGame(); A.meta.mark=0;
  A.stage=9; const s0=A.score;
  A.nextStage();
  ok(A.stage===10 && A.score>s0,'이정표 층 도달 시 보너스 점수', '+'+(A.score-s0)+'점');
  ok(A.meta.mark===10,'도달한 이정표가 저장된다','mark='+A.meta.mark);

  // ③ 자기 기록 돌파 — 첫 판(기록 1~2층)에는 뜨지 않는다
  A.meta.bestStage=1; A.startGame();
  A.stage=4; A.nextStage();
  ok(A.brokeRecord===false,'기록이 1층일 때는 돌파를 알리지 않는다 (모든 층이 신기록이면 의미가 없다)');
  A.meta.bestStage=8; A.startGame();
  A.stage=8; A.nextStage();
  ok(A.brokeRecord===true,'기록(8층)을 넘으면 돌파를 알린다');
  const once=A.brokeRecord; A.stage=12; A.nextStage();
  ok(once===true && A.brokeRecord===true,'돌파 알림은 판에 한 번만 (매 층 반복하지 않는다)');

  // ④ 손감각 등급 — 표본이 모자라면 말하지 않는다
  A.meta.hand={errs:[]};
  ok(A.handGrade()===null,'던진 기록이 없으면 등급을 말하지 않는다');
  A.meta.hand={errs:new Array(A.HAND_MIN-1).fill(0.01)};
  ok(A.handGrade()===null,`표본 ${A.HAND_MIN}발 미만이면 등급 보류`);
  A.meta.hand={errs:new Array(A.HAND_MIN).fill(0.01)};
  ok(A.handGrade()!==null,'표본이 차면 등급이 나온다');

  // ⑤ 등급 임계값이 §11 에서 실측한 허용폭(반폭)과 맞는가.
  //    등급이 "이 손이면 몇 층까지" 를 뜻해야 플레이어가 쓸 수 있는 지표가 된다.
  console.log('  등급: '+A.HAND_GRADES.map(g=>g.t+' ≤'+(g.max*100).toFixed(1)+'%'+(g.f?'('+g.f+'층)':'')).join(' · '));
  ok(A.HAND_GRADES.every((g,i)=>i===0||g.max>A.HAND_GRADES[i-1].max),'등급 임계값이 단조 증가');
  ok(A.HAND_GRADES[A.HAND_GRADES.length-1].max>1,'마지막 등급이 모든 오차를 받는다 (등급 없음 상태가 안 생긴다)');

  // ⑥ **가장 중요** — 이 지표가 실제 실력을 반영하는가.
  //    잘 던지면 올라가고 엉망으로 던지면 내려가야 한다. 아니면 거짓 지표다.
  function playThrows(err,n){
    A.meta.hand={errs:[]};
    for(let i=0;i<n;i++){
      plain(6); A.newArrow();
      const ip=A.idealPower(); if(ip==null) continue;
      A.setAim(Math.round((A.aLo+A.aHi)/2), Math.max(0,Math.min(1,ip+err)));
      A.launch();
      let t=0; while(A.state==='fly'&&t<8){ A.update(1/120); t+=1/120; }
    }
    return A.handGrade();
  }
  const good=playThrows(0, 14), bad=playThrows(0.30, 14);
  console.log(`  정확히 던진 손: ${good?good.grade.t+' (오차 '+(good.avg*100).toFixed(1)+'%)':'(없음)'}`);
  console.log(`  엉망으로 던진 손: ${bad?bad.grade.t+' (오차 '+(bad.avg*100).toFixed(1)+'%)':'(없음)'}`);
  ok(good&&bad,'두 경우 모두 등급이 계산된다');
  ok(good.avg<bad.avg,'정확히 던질수록 오차가 작게 기록된다',
     (good.avg*100).toFixed(1)+'% < '+(bad.avg*100).toFixed(1)+'%');
  ok(good.idx<bad.idx,'정확히 던진 손이 더 높은 등급을 받는다 (지표가 실력을 반영한다)',
     good.grade.t+' > '+bad.grade.t);

  // ⑦ 표본은 최근 N발만 — 옛 실력에 발목이 잡히면 늘어도 안 올라간다
  A.meta.hand={errs:new Array(A.HAND_N+30).fill(0.2)};
  A.startGame(); plain(6); A.newArrow();
  const ip2=A.idealPower();
  if(ip2!=null){ A.setAim(Math.round((A.aLo+A.aHi)/2), ip2); A.launch(); }
  ok(A.meta.hand.errs.length<=A.HAND_N,`표본이 최근 ${A.HAND_N}발로 유지된다`,A.meta.hand.errs.length+'발');

  // ⑧ 모을 것이 남아 있는가 — 업적이 몇 판에 다 열리면 수집 동기가 죽는다
  console.log('  업적 '+A.ACH.length+'개: '+A.ACH.map(a=>a.t).join(', '));
  ok(A.ACH.length>=15,'업적이 15개 이상이다 (몇 판에 다 열리지 않는다)',A.ACH.length+'개');
  ok(new Set(A.ACH.map(a=>a.id)).size===A.ACH.length,'업적 id 가 겹치지 않는다');
  ok(A.ACH.some(a=>a.id==='s30')&&A.ACH.some(a=>a.id==='hand'),'후반·숙련 업적이 있다');

  // ⑨ 시작 화면이 이걸 실제로 보여주는가.
  //    하네스가 paintStartScreen 을 한 번도 부르지 않고 있었다 — 노출만 돼 있었다.
  //    보상 계층은 '보여주는 것' 이 전부라서, 그리다 터지면 계층 자체가 없는 것과 같다.
  function startText(setup){
    setup();
    let err=null; try{ A.paintStartScreen(); }catch(e){ err=e&&(e.message||String(e)); }
    return {err, rec:els.startRec.innerHTML||els.startRec.textContent||'', daily:els.dailyRec.textContent||''};
  }
  const sNew=startText(()=>{ A.meta.hand={errs:[]}; A.meta.mark=0; });
  ok(sNew.err===null,'기록이 없는 첫 실행에서도 시작 화면이 그려진다', sNew.err||'');
  ok(!/손감각/.test(sNew.rec),'표본이 없으면 손감각을 띄우지 않는다');

  const sPro=startText(()=>{ A.meta.hand={errs:new Array(20).fill(0.03)}; A.meta.mark=15; });
  ok(sPro.err===null,'기록이 있는 실행에서도 그려진다', sPro.err||'');
  console.log('  시작 화면: '+sPro.rec.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim());
  ok(/손감각/.test(sPro.rec)&&/명인/.test(sPro.rec),'손감각 등급이 시작 화면에 보인다');
  ok(/단청/.test(sPro.rec),'최고 도달 이정표가 시작 화면에 보인다');
  ok(/업적/.test(sPro.rec),'업적 개수도 함께 보인다');

  // HUD 의 '다음 목표' 줄도 그려지는지 (paintBar 경로)
  A.meta.bestStage=9; A.startGame(); A.stage=6; A.setupStage(); A.newArrow();
  const climb=els.climb.innerHTML||'';
  console.log('  HUD 다음 목표: '+climb.replace(/<[^>]*>/g,''));
  ok(/\d+층/.test(climb),'HUD 에 다음 목표가 층수로 표시된다', climb.replace(/<[^>]*>/g,''));
}

hdr('20. 기록 저장 — 판이 끝나면 남고, 다시 켜도 보인다');
{
  // v0.7 승격 때 못 옮긴 빈칸. 옛 검사는 state='power'; power=p 라는 사라진 입력 모델에
  // 묶여 있었다. 새 입력(setAim+launch)으로 다시 쓴다.
  // 저장은 '썼는가' 가 아니라 **'다시 켰을 때 보이는가'** 가 진짜 검사라서, 같은
  // localStorage 를 물린 두 번째 게임을 띄워 확인한다.
  const G=boot({});                     // 기록이 하나도 없는 새 설치
  const B=G.A;
  /** 한 발 던지고 결과·층전환까지 소화한다. off 를 주면 그만큼 일부러 틀리게 던진다.
   *  바람은 끈다 — idealPower() 는 바람 보정을 안 하므로(깃발을 읽어 미리 겨누는 것이
   *  플레이어의 실력이다) 바람이 부는 층에서는 '정확히' 던져도 빗나간다. 여기서 재는
   *  것은 난이도가 아니라 기록 저장이므로 그 변수를 뺀다. */
  function playThrow(X,off){
    if(X.state!=='aim') return;
    X.wind=0;
    const ip=X.idealPower();
    const p = ip==null ? 0.5 : Math.max(0,Math.min(1,ip+(off||0)));
    X.setAim(Math.round((X.aLo+X.aHi)/2), p); X.launch();
    let t=0; while(X.state==='fly'&&t<8){ X.update(1/120); t+=1/120; }
    let u=0; while(X.state==='result'&&u<3){ X.update(1/60); u+=1/60; }
    let v=0; while(X.state==='clear'&&v<4){ X.update(1/60); v+=1/60; }
  }
  const throwOne=off=>playThrow(B,off);
  ok(B.best===0 && (B.meta.bestStage||1)===1,'새 설치는 기록이 비어 있다',
     'best='+B.best+' bestStage='+B.meta.bestStage);

  B.startGame();
  let guard=0;
  while(B.stage<11 && B.state!=='over' && guard++<300) throwOne(0);     // 정확히 던져 올라간다
  const climbed=B.stage, scoreAtTop=B.score;
  console.log(`  정확히 던져 ${climbed}층까지 · ${scoreAtTop}점 · ${guard}발`);
  ok(climbed>=11,'자동 플레이가 11층까지 오른다 (이정표·업적 경로를 지나간다)','stage='+climbed);
  guard=0;
  while(B.state!=='over' && guard++<200) throwOne(-0.45);               // 일부러 약하게 → 게임오버
  ok(B.state==='over','목표 미달 + 화살 소진 → 게임 오버','state='+B.state);

  // ① 메모리상 기록
  ok(B.best>0,'최고점이 올라갔다','best='+B.best);
  ok(B.meta.bestStage>=11,'최고 층이 기록됐다','bestStage='+B.meta.bestStage);
  ok(B.meta.totalIn>0,'누적 적중이 쌓였다','totalIn='+B.meta.totalIn);
  ok(B.meta.ach.s10===1,'10층 업적이 해금됐다');
  ok(B.meta.mark===10,'이정표(종루) 도달이 기록됐다','mark='+B.meta.mark);
  ok(B.meta.hand && B.meta.hand.errs.length>0,'손감각 표본이 쌓였다',
     (B.meta.hand?B.meta.hand.errs.length:0)+'발');
  ok(B.brokeRecord===false,'첫 판에서는 기록 돌파를 알리지 않았다');

  // ② localStorage 에 실제로 씌었는가
  ok('tuho_best' in G.store,'tuho_best 가 저장됐다');
  ok('tuho_meta' in G.store,'tuho_meta 가 저장됐다');
  let saved=null, parseErr=null;
  try{ saved=JSON.parse(G.store['tuho_meta']); }catch(e){ parseErr=e.message; }
  ok(parseErr===null,'저장된 meta 가 올바른 JSON 이다', parseErr||'');
  ok(saved && saved.bestStage===B.meta.bestStage && saved.mark===B.meta.mark,
     '저장된 값이 메모리와 일치한다', saved?('bestStage='+saved.bestStage+' mark='+saved.mark):'');
  ok(saved && saved.hand && saved.hand.errs.length>0,'손감각 표본까지 저장된다');

  // ③ **다시 켜기** — 같은 localStorage 로 새 게임을 띄운다
  const R=boot(G.store), RB=R.A;
  ok(RB.best===B.best,'다시 켜면 최고점이 복원된다',RB.best+' / '+B.best);
  ok(RB.meta.bestStage===B.meta.bestStage,'최고 층이 복원된다',RB.meta.bestStage+'층');
  ok(RB.meta.mark===B.meta.mark,'이정표가 복원된다','mark='+RB.meta.mark);
  ok(RB.meta.ach.s10===1,'업적이 복원된다');
  ok(RB.meta.hand && RB.meta.hand.errs.length===B.meta.hand.errs.length,
     '손감각 표본이 복원된다 (등급이 초기화되지 않는다)',
     (RB.meta.hand?RB.meta.hand.errs.length:0)+'발');
  const hg=RB.handGrade();
  ok(hg!==null,'다시 켠 직후에도 손감각 등급이 바로 나온다', hg?hg.grade.t+' '+(hg.avg*100).toFixed(1)+'%':'');
  let perr=null; try{ RB.paintStartScreen(); }catch(e){ perr=e.message; }
  ok(perr===null,'복원된 기록으로 시작 화면이 그려진다', perr||'');
  const rec=R.els.startRec.innerHTML||'';
  console.log('  다시 켠 시작 화면: '+rec.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
  ok(/종루/.test(rec),'복원된 이정표가 시작 화면에 보인다');
  ok(/손감각/.test(rec),'복원된 손감각 등급이 시작 화면에 보인다');

  // ④ 기록이 있는 상태로 다시 하면 돌파가 뜬다.
  //    기록을 5층으로 낮춰 두고 그걸 넘긴다 — 11층을 두 번 오르게 할 필요는 없다.
  RB.meta.bestStage=5; RB.startGame();
  let g2=0;
  while(RB.stage<=6 && RB.state!=='over' && g2++<200) playThrow(RB,0);
  ok(RB.brokeRecord===true,'기록(5층)을 넘으면 돌파를 알린다','stage='+RB.stage);
  ok(RB.meta.ach.over===1,'자기 돌파 업적이 해금된다');

  // ⑤ 일일 도전 기록도 저장·복원된다
  const D=boot({}), DB=D.A;
  DB.startGame('daily'); DB.stage=7; DB.score=640; DB.gameOver();
  ok('tuho_daily' in D.store,'tuho_daily 가 저장됐다');
  const D2=boot(D.store).A;
  ok(D2.daily.best===640 && D2.daily.stage===7,'다시 켜면 오늘 기록이 복원된다',
     'best='+D2.daily.best+' stage='+D2.daily.stage);
  ok(D2.dailyView().plays>=1,'오늘 시도 횟수도 복원된다','plays='+D2.dailyView().plays);
}

hdr('21. 사용법 — 안내가 실제 조작과 맞는가');
{
  // 이 검사가 없어서 시작 화면이 **삭제된 조작**을 반년 가까이 설명했다.
  // v0.6 의 '당겼다 놓기 + 예측 궤적' 문구가 v0.7(손으로 던지기)로 바뀐 뒤에도 남아,
  // 새 플레이어가 없는 게임의 설명을 읽고 시작했다. 코드가 바뀌면 안내도 깨져야 한다.
  const head=src.slice(0, src.indexOf('<script>'));   // 마크업만 본다

  const 버린조작=[['당긴다','당겼다 놓기'],['당겼다','당겼다 놓기'],
                 ['길이 = 힘','당김 길이로 세기 조절'],['궤적을 보며','조준 예측 궤적']];
  const 남은것=버린조작.filter(([w])=>head.includes(w));
  ok(남은것.length===0,'버린 조작을 설명하는 문구가 없다',
     남은것.map(([w,d])=>`"${w}"(${d})`).join(', ')||'');
  // 실제 조작이 실제로 적혀 있는가 — 지우기만 하고 안 쓰면 더 나쁘다
  ok(/빠르기/.test(head),'긋는 빠르기가 세기라는 것이 적혀 있다');
  ok(/겨누는 선은 없어요/.test(head),'예측선이 없다는 것을 분명히 말한다');

  // 사용법 화면이 실제로 있고 열고 닫을 수 있는가
  ok(/<div id="help"/.test(head),'사용법 화면이 있다');
  ok(/id="helpBtn"/.test(head) && /id="helpClose"/.test(head),'여는 버튼과 닫는 버튼이 있다');
  ok(/helpBtn'\)\.addEventListener/.test(src) && /helpClose'\)\.addEventListener/.test(src),
     '두 버튼에 동작이 붙어 있다');
  ok(/\$\('helpBody'\)\.scrollTop=0/.test(src),'열 때 맨 위부터 보인다 (긴 문서라 스크롤이 남는다)');

  // 규칙을 빠짐없이 다루는가 — 하나라도 빠지면 "자세한 사용법" 이 아니다
  const body=head.slice(head.indexOf('<div id="help"'));
  const 다룰것=['던지는 법','빗나갔을 때','관(貫)','귀(耳)','전관','이정표'.replace('이정표','처마'),
               '손감각','변주','오늘의 도전','이어하기'];
  const 빠진것=다룰것.filter(k=>!body.includes(k));
  ok(빠진것.length===0,'핵심 규칙을 모두 다룬다', 빠진것.join(', ')||`${다룰것.length}개 항목`);

  // 문서에 적힌 수치가 코드와 맞는가 — 틀린 설명은 없는 설명보다 나쁘다
  ok(body.includes('×2.5') && /gwan:\s*\{mul:2\.5/.test(src),'관 배수가 코드와 일치 (×2.5)');
  ok(body.includes('×2') && /ear:\s*\{mul:2\.0/.test(src),'귀 배수가 코드와 일치 (×2)');
  ok(body.includes('화살 <b>5발</b>') && /arrowsTotal=5/.test(src),'한 층 화살 수가 코드와 일치 (5발)');
  ok(body.includes('화살 3발') && /arrowsLeft=3;/.test(src),'이어하기 화살 수가 코드와 일치 (3발)');
  const quota=/quota = s<=2 \? 1 : s<=8 \? 2 : s<=16 \? 3 : 4/.test(src);
  ok(quota && body.includes('1~2층 <b>1발</b>') && body.includes('17층부터 <b>4발</b>'),
     '층별 목표 개수가 코드와 일치');
}

console.log(`\n${'='.repeat(50)}\n모두의 화살촉: ${fails} 실패 / ${warns} 경고`);
process.exit(fails?1:0);
