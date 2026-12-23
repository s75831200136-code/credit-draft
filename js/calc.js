/* 純計算，不碰畫面。改這裡之後一定要看頁尾的自我檢查。 */
(function(g){
const E=1e-6, fl=x=>Math.floor(x+E), rd=x=>Math.floor(x+0.5+E);
/* 土地增值稅。依土地稅法第 33、34 條與財政部稅務入口網試算頁的公式、進位方式。
   cur 本次每㎡現值、orig 前次每㎡現值、idx 物價指數(%)、area 宗地㎡、n/d 持分、cost 改良費用、months 持有月數、urban 是否都市土地 */
function lvit(q){
  for(const k of ["cur","orig","idx","area","n","d"]) if(!(q[k]>0)) return {err:"資料不足，無法試算"};
  if(q.n>q.d) return {err:"持分的分子不能大於分母"};
  if(!(q.cost>=0)||!(q.months>=0)) return {err:"改良費用或前次移轉年月有誤"};
  const sq=q.area*q.n/q.d, now=fl(q.cur*sq), b=fl(q.orig*q.idx/100*sq), a=now-b-q.cost;
  if(a<=0) return {now,b,a,sq,rate:0,general:0,self:0,cut:0};
  const y=q.months, cut=y>=480?.4:y>=360?.3:y>=240?.2:0, r=a/b, g=r>=2?2:r>=1?1:0;
  const rate=[.2,.3-.1*cut,.4-.2*cut][g], k=[0,.1*(1-cut),.3*(1-cut)][g], gen=a*rate-b*k;
  const lim=q.urban?300:700, p=Math.min(1,lim/sq);
  return {now,b,a,sq,ratio:r,rate,k,cut,general:rd(gen),self:rd(a*.1*p+gen*(1-p)),part:p<1};
}
/* 月付金（本息平均攤還）。p 元、rate 年利率%、years 年、grace 寬限年。寬限期內只付息，之後以剩餘期數攤還 */
function pay(p,rate,years,grace=0){ const n=Math.round((years-grace)*12),r=rate/1200; if(!(p>0)||!(rate>=0)||!(n>0)||!(grace>=0)) return null;
  return {first:grace?rd(p*r):null,after:rd(r?p*r/(1-Math.pow(1+r,-n)):p/n)} }
/* 可負擔月付金回推本金（元），與 pay 相反 */
function principal(m,rate,years,grace=0){ const n=Math.round((years-grace)*12),r=rate/1200; if(!(m>0)||!(rate>=0)||!(n>0)||!(grace>=0)) return null; return fl(r?m*(1-Math.pow(1+r,-n))/r:m*n) }
/* 文字裡疑似身分證、居留證或手機號碼 */
const pii=s=>/[A-Za-z][1289A-Da-d]\d{8}(?!\d)/.test(s)||/09\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/.test(s);
/* 央行購置住宅規定，115/12/18 生效。只回報所填事實碰到哪些條件，不判定適用。
   來源：央行 2026-12-17 新聞稿與「問與答」。臺中市依「其他地區」門檻。 */
const CBC={from:"2026-12-18",checked:"2026-12-23",luxury:5000,cap:"4 成"};   // luxury：臺中市高價住宅門檻，萬元
function cbc({buy,price,loans,house,grace}){ if(!buy) return {na:true}; const no=[]; 
  if(price>=CBC.luxury) no.push("高價住宅"); if(loans==="2") no.push("已有 2 戶以上房貸"); if(loans==="1") no.push("已有 1 戶房貸"); if(loans==="0"&&house==="1") no.push("無房貸但已有房屋");
  return {hit:no,graceBad:no.length>0&&grace>0} }
const months=(y,m,Y,M)=>(Y-y)*12+M-m;
/* 統一編號檢查碼（112 年起以 5 整除） */
function ubn(s){ if(!/^\d{8}$/.test(s)) return false; const w=[1,2,1,2,1,2,4,1]; let t=0;
  [...s].forEach((c,i)=>{const v=c*w[i]; t+=Math.floor(v/10)+v%10}); return t%5===0||(s[6]==="7"&&(t+1)%5===0) }
function lot(s){ const m=/^\s*(\d{1,4})(?:\s*[-－之]\s*(\d{1,4}))?\s*(?:地號|號)?\s*$/.exec(s||""); return m?m[1].padStart(4,"0")+(m[2]||"0").padStart(4,"0"):null }
/* 官方試算頁 2026-12-23 實際跑出的答案：[輸入, 一般用地, 自用住宅] */
const Q=(cur,orig,idx,area,n,d,months,urban=true)=>({cur,orig,idx,area,n,d,months,urban,cost:0});
const OFFICIAL=[[Q(60000,40000,110,600,500,10000,96),96000,48000],[Q(60000,25000,112.3,600,500,10000,96),203100,95775],[Q(60000,15000,112.3,600,500,10000,96),366255,129465],
 [Q(60000,25000,112.3,600,500,10000,307),200790,95775],[Q(60000,15000,150.7,123.45,1,3,427),350364,153881],[Q(60000,3000,300.4,987.65,77,1000,559),1117465,387759],
 [Q(85100,12345,237.9,74,1,1,559),941872,412411],[Q(40000,10000,200,100,1,1,96),400000,200000],[Q(60000,10000,200,100,1,1,96),1000000,400000],[Q(40000,40000,110,100,1,1,96),0,0],
 [Q(85100,20000,118.6,900,1,2,201),7846200,4456800],[Q(8510,2000,118.6,1800,1,2,201,false),1569240,778380],[Q(60000,25000,120,100,1,1,240),600000,300000]];
function selftest(){ const bad=[]; let n=0; const t=(name,ok)=>{n++; if(!ok) bad.push(name)};
  OFFICIAL.forEach(([q,x,s],i)=>{const r=lvit(q); t("官方試算 "+(i+1),r.general===x&&r.self===s)});
  t("缺資料不試算",!!lvit(Q(60000,0,110,600,1,1,96)).err); t("持分有誤",!!lvit(Q(60000,40000,110,600,3,2,96)).err);
  t("改良費用",lvit({...Q(60000,40000,110,600,500,10000,96),cost:80000}).general===80000);
  t("持有月數",months(2006,12,2026,12)===240&&months(2007,1,2026,12)===239);
  t("統編檢查碼",ubn("04595257")&&!ubn("04595258")&&!ubn("1234"));
  t("地號",lot("123")==="01230000"&&lot("12-3")==="00120003"&&lot("12－3地號")==="00120003"&&lot("abc")===null);
  t("月付金",pay(9e6,2.5,30).after===35561&&pay(85e5,2.3,30).after===32708&&pay(85e5,3.3,30).after===37226);
  t("寬限期與零利率",pay(12e5,0,10).after===10000&&pay(9e6,2.5,30,2).first===18750&&pay(9e6,2.5,30,30)===null);
  t("央行條件",cbc({buy:true,price:1250,loans:"1",house:"1",grace:2}).graceBad&&!cbc({buy:true,price:1250,loans:"0",house:"0",grace:2}).hit.length&&cbc({buy:true,price:5000,loans:"0",house:"0",grace:0}).hit[0]==="高價住宅"&&cbc({buy:false}).na);
  t("回推本金",Math.abs(principal(35561,2.5,30)-9e6)<200&&principal(1e4,0,10)===12e5&&principal(-1,2,30)===null);
  t("個資格式",pii("A123456789")&&pii("電話0912-345-678")&&!pii("96979933")&&!pii("繼光段123-4地號"));
  return {n,bad} }
g.PD={principal,pii,pay,cbc,CBC,lvit,months,ubn,lot,selftest};
if(typeof module!=="undefined") module.exports=g.PD;
})(typeof window!=="undefined"?window:globalThis);