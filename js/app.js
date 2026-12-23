"use strict";
/* 畫面與流程。計算在 calc.js，成交案例規則在「成交案例篩選_試用版」，初稿句型在 drafts.js。 */
const VER="0.7.0",$=i=>document.getElementById(i),P=window.PD,C=window.Core,F=C&&C.F,D=window.DEALS,Q=window.PARAMS;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const f=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:2}),n1=x=>x==null?"—":x.toLocaleString("en-US",{minimumFractionDigits:1,maximumFractionDigits:1}),wan=x=>f(x)+" 萬元",dstr=n=>`${Math.floor(n/1e4)}-${String(Math.floor(n/100)%100).padStart(2,"0")}-${String(n%100).padStart(2,"0")}`;
const GP="geo/";/* 圖資位置；網路版由 build_web.py 改寫 */
const LP="lot/";/* 由門牌找地號；空字串＝不提供 */
const FILL="人工填寫",OK="已帶入",ASK="待人工確認",NONE="查無",CREDIT=["聯徵信用資料","票據信用","動產擔保（聯徵 N60）","身分證領補換","監護、輔助宣告","更生、清算公告","訴訟紀錄"],KINDS=["住宅大樓","華廈","公寓","透天厝"];
/* 欄位：[代號, 名稱, 類型, 選項或提示]。n 數字、i 整數、t 文字、s 選單、d 日期、a 多行 */
const STEPS=[
["地址與案件",[["addr","門牌地址（先填這格）","t","例如 臺中市西區四維街1號"],["dist","行政區","s",[]],["code","案件代號（勿填姓名）","t","例如 A-001"],["use","借款用途","s",["購置自用住宅","購置其他住宅","原屋增貸或週轉","其他"]],["amt","申請金額（萬元）","n"],["yr","期限（年）","i"],["grace","寬限期（年）","n","沒有就填 0"],["rate","試算利率（%）","n"]]],
["土地",[["sec","段（選填，從清單選）","t",""],["lot","地號（選填）","t","123 或 123-4"],["ldist","土地行政區（與門牌不同才選）","s",[]],["n","持分分子","i"],["d","持分分母","i"],["py","前次移轉：民國年","i"],["pm","前次移轉：月","i"],["orig","前次移轉現值（元／㎡）","n"],["urban","土地類型","s",["都市土地","非都市土地"]],["deedDate","謄本日期","d"]]],
["建物",[["kind","建物型態","s",KINDS],["barea","建物面積（㎡，不含車位）","n"],["cy","完工：民國年","i"],["cm","完工：月","i"],["lien","他項權利","t","依謄本填寫"]]],
["買賣與稅",[["price","買賣總價（萬元，含車位）","n"],["park","其中車位價（萬元）","n","沒有就填 0"],["contractDate","買賣契約日期","d"],["cost","土地改良費用（元）","n","沒有就填 0"],["selfuse","是否符合自用住宅稅率","s",["是","否"]]]],
["成交案例",[["scope","搜尋範圍","s",["同路段","同行政區"]],["road","路段（從清單選）","t",""],["presale","成交類別","s",["一般成交","預售屋或分件登記"]],["why","放寬範圍或型態的理由","s",window.RELAX_REASONS||[]]]],
["借戶",[["ubn","任職公司統一編號","t",""],["house","名下有無房屋","s",["無","有"]],["loans","已有房貸戶數","s",["無","1 戶","2 戶以上"]],["inc","每月認列收入（元）","n"],["debt","其他負債月付金（元）","n","沒有就填 0"]]],
["檢查與產出",[["appr","鑑估值（萬元）","n","人工填寫，工具不估價"],["apct","行內成數（%）","n"],["ded","擔保值扣除的土增稅","s",["移轉前預估稅額","移轉後重設，以 0 元計"]],["cap4","央行成數（人員確認）","s",["不適用成數上限","適用 4 成上限"]],["dcap","行內負債收入比上限（%）","n"]]]];
const DEF={use:"購置自用住宅",urban:"都市土地",scope:"同路段",presale:"一般成交"},OPS=[["op_credit","徵信意見"],["op1","5P：借款戶"],["op2","5P：資金用途"],["op3","5P：還款來源"],["op4","5P：債權保障"],["op5","5P：授信展望"]];
const FL=STEPS.flatMap(s=>s[1]),ALL=[...FL.map(x=>x[0]),...CREDIT.flatMap((_,i)=>["cr"+i,"cd"+i]),...OPS.map(x=>x[0])],LAB=Object.fromEntries([...FL.map(x=>[x[0],x[1].replace(/（.*/,"")]),...OPS,...CREDIT.flatMap((c,i)=>[["cr"+i,c],["cd"+i,c+"查詢日期"]])]);
const KEY="credit-draft-v1",today=new Date();today.setHours(0,0,0,0);const NY=today.getFullYear()-1911,NM=today.getMonth()+1;
let st={over:{},picks:{},types:[],auto:{}},I={},E=[],res=null,rev=null,X=null,edited=false,cur="p1",made="",edit="";
const v=k=>$(k)?$(k).value.trim():"",num=k=>{const s=v(k).replace(/,/g,"");return /^\d+(\.\d+)?$/.test(s)?+s:NaN},has=k=>v(k)!=="";

/* ── 帶入欄位：狀態只有四種；人工改過就保留原值 ── */
function put(k,label,step,a){ // a:{v,text,st,src,num:格式函式}
  let o=st.over[k];if(o&&o.c&&o.base!==(a.text||"")){delete st.over[k];o=undefined}const i={k,label,step,auto:a.text||"",st:a.st,src:a.src,v:a.v,text:a.text||"",num:!!a.num,cf:a.st===ASK&&a.v!==undefined,done:a.st===OK,way:a.st===FILL?"人工":a.st};
  if(o){i.v=a.num?+o.v:o.v;i.text=a.num?a.num(+o.v):o.v;i.done=true;i.mod=a.st!==FILL&&!!a.text;i.moved=o.base!==i.auto;i.way=o.c?"人員已確認":i.mod?`人工修改（原值：${i.auto}）`:FILL;i.src=o.c?`${a.src}；人員已確認`:i.mod?`人員修改，原來源：${a.src}`:"人員填寫";if(o.c)i.mod=false}
  else if(a.st!==OK&&!a.text)i.text="";
  I[k]=i;return i.done?i.v:NaN}
const lack=(ks)=>{const m=ks.filter(k=>!has(k)).map(k=>LAB[k]);return m.length?`缺輸入：${m.join("、")}`:""};
/* 計算欄位：缺資料就列為人工填寫，並說明缺什麼 */
const calc=(k,label,step,val,fmt,src,need)=>put(k,label,step,Number.isFinite(val)?{v:val,text:fmt(val),st:OK,src,num:fmt}:{st:FILL,src:need||src});

/* ── 資料檔：用到才讀 ── */
const L={};function data(u){if(L[u]==="ok")return true;if(!L[u]){L[u]="wait";const s=document.createElement("script");s.src=u;s.onload=()=>{L[u]="ok";s.remove();run()};s.onerror=()=>{L[u]="bad";s.remove();run()};document.head.append(s)}return false}
const busy=()=>Object.values(L).includes("wait"),wait=u=>({text:L[u]==="bad"?"資料檔讀取失敗":"讀取中",st:ASK,src:u});

function errors(){E=[];const e=(k,t)=>E.push([k,t]);
  FL.forEach(([k,,t])=>{if("ni".includes(t)&&has(k)){const x=num(k);if(isNaN(x))e(k,LAB[k]+"：請填數字");else if(t==="i"&&x%1)e(k,LAB[k]+"：請填整數")}});
  ALL.forEach(k=>{if(has(k)&&P.pii(v(k)))e(k,LAB[k]+"：疑似身分證字號或手機號碼，請移除")});
  if(has("code")&&!/^[A-Za-z0-9_-]{1,20}$/.test(v("code")))e("code","案件代號：限英文、數字、- 與 _，請勿輸入姓名");
  if(has("lot")&&!P.lot(v("lot")))e("lot","地號：格式如 123 或 123-4");if(has("ubn")&&!P.ubn(v("ubn")))e("ubn","任職公司統一編號：檢查碼不符，請核對");
  if(num("n")>num("d"))e("n","持分：分子不能大於分母");if(num("d")===0)e("d","持分分母：不能是 0");
  [["py","pm","前次移轉"],["cy","cm","完工"]].forEach(([y,m,t])=>{if(num(m)<1||num(m)>12)e(m,t+"：月份應為 1~12");if(num(y)*12+num(m)>NY*12+NM||num(y)>NY)e(y,t+"：不能晚於今天")});
  if(num("grace")>=num("yr"))e("grace","寬限期：要短於期限");if(num("park")>=num("price"))e("park","車位價：要小於買賣總價");["apct","dcap"].forEach(k=>{if(num(k)>100)e(k,LAB[k]+"：不能超過 100%")});
  [["sec",()=>!secOf()],["road",()=>D&&!roadsOf().includes(road())]].forEach(([k,b])=>{if(has(k)&&has("dist")&&b())e(k,LAB[k]+"：清單裡沒有，請從清單選")});}
const ld=()=>v("ldist")||v("dist"),secOf=()=>(window.SECTIONS[ld()]||[]).find(x=>x[0]===v("sec")),road=()=>v("road").replace(/台/g,"臺");
let RC={};function roadsOf(d=v("dist")){if(!D||!d)return[];const i=D.dist.indexOf(d);return RC[d]=RC[d]||[...new Set(D.rows.filter(r=>r[F.dist]===i).map(r=>D.road[r[F.road]]))].filter(Boolean).sort((a,b)=>a.localeCompare(b,"zh-TW"))}

function compute(){I={};const M=window.META,G="自動計算";
  // 1 案件
  const yr=num("yr"),gr=num("grace"),rate=num("rate"),amt=num("amt"),py=P.pay(amt*1e4,rate,yr,gr);
  const pay=calc("pay","每月應繳本息",1,py?py.after:NaN,x=>f(x)+" 元"+(py&&py.first!==null?`（寬限期內 ${f(py.first)} 元）`:"")+(rate>=0?`，假設年利率 ${rate}%`:""),"自動計算，本息平均攤還",lack(["amt","yr","grace","rate"]));
  // 2 土地
  const S=secOf(),lt=P.lot(v("lot")),ls=`臺中市政府地政局 ${M.land["年度"]} 年公告土地現值檔`,lu=S&&`data/land/${M.land.shards?S[2]%M.land.shards:S[2]}.js`,nd=lack(["dist","sec","lot"]);let hit=null,no=null;
  if(nd||!S||!lt)no={st:FILL,src:nd||"段名或地號有誤"};else if(!data(lu))no=wait(lu);else{hit=LAND[S[2]][lt];if(!hit)no={text:"檔案中沒有此地號",st:NONE,src:ls}}
  const LA=st.auto.lot===1,gs1=a=>LA&&a.st!==FILL?{...a,st:ASK,src:a.src+"；地號由門牌推估，請核對謄本"}:a;const zero=(x,t)=>x?null:{text:`官方檔沒有${t}`,st:ASK,src:ls},m2=x=>f(x)+" ㎡",pm2=x=>f(x)+" 元／㎡";
  const oldY=NY!==M.land["年度"],lvOK=x=>oldY?{v:x,text:`${pm2(x)}（${M.land["年度"]} 年資料，今年是 ${NY} 年，請更新）`,st:ASK,src:ls}:{v:x,text:pm2(x),st:OK,src:ls};
  const la=put("larea","宗地面積",2,{...gs1(no||zero(hit[0],"面積")||{v:hit[0],text:m2(hit[0]),st:OK,src:ls}),num:m2}),lv=put("lval","公告土地現值",2,{...gs1(no||zero(hit[1],"現值")||lvOK(hit[1])),num:pm2});
  calc("lshare","土地持分面積",2,la*num("n")/num("d"),x=>f(x)+" ㎡",`宗地面積 × ${v("n")}／${v("d")}`,lack(["n","d"])||"宗地面積待確認");
  // 污染場址
  let ps={st:ASK,text:"資料檔尚未取得",src:"環境部場址檔"};
  if(M.sites){const s=`環境部場址檔 ${M.sites["日期"]}`,u="data/sites.js";if(nd||!S||!lt)ps={st:FILL,src:nd||"段名或地號有誤"};else if(!data(u))ps=wait(u);else{
    const h=SITES.filter(x=>x[1]===ld()&&x[3].some(l=>l[0]===v("sec")&&l[1]===lt)),un=SITES.filter(x=>x[1]===ld()&&x[7]&&!x[6]),uo=SITES.filter(x=>x[1]===ld()&&x[7]&&x[6]).length;
    ps=h.length?{v:1,text:h.map(x=>`${x[0]}（${x[4]}，公告 ${x[5]||"日期不明"}${x[6]?`，${x[6]} 解除`:"，未解除"}）`).join("\n"),st:h.length>1?ASK:OK,src:s}:{...(un.length?{v:1}:{}),text:"檔案中沒有此地號"+(un.length?`\n同區有 ${un.length} 筆列管中場址對不到現行地號，請確認是否為本案土地：${un.slice(0,3).map(x=>x[2].replace(/臺中市|\(部分\)/g,"")).join("；")}${un.length>3?"…":""}`:"")+(uo?`\n另有 ${uo} 筆已解除的場址，舊地號對不到現行地籍`:""),st:un.length?ASK:NONE,src:s}}}
  put("site","污染場址",2,gs1(ps.st===NONE&&LA?{...ps,v:1}:ps));
  // 3 建物
  const am=num("cy")>0&&num("cm")>0?P.months(num("cy"),num("cm"),NY,NM):NaN,ping=num("barea")/3.305785;
  put("kindage","型態、屋齡",3,has("kind")&&am>=0?{v:1,text:`${v("kind")}，${Math.floor(am/12)} 年`,st:OK,src:`輸入，屋齡由完工年月計算；${deed()}`,...(["kind","cy","cm"].some(k=>st.auto[k])?{st:ASK,src:SAME}:{})}:{st:FILL,src:lack(["kind","cy","cm"])});
  calc("ping","建物面積",3,ping>0?num("barea"):NaN,x=>`${f(x)} ㎡（${(x/3.305785).toFixed(2)} 坪），不含車位`,st.auto.barea?SAME:"輸入，坪數自動換算；"+deed(),lack(["barea"]));if(st.auto.barea&&!st.over.ping&&ping>0){const t=I.ping.text;put("ping","建物面積",3,{v:num("barea"),text:t,st:ASK,src:SAME,num:x=>`${f(x)} ㎡（${(x/3.305785).toFixed(2)} 坪），不含車位`})}
  const sl=same();put("same","同門牌成交紀錄",3,sl===null?{st:FILL,src:lack(["dist","addr"])||"門牌要寫到「號」"}:sl.length?{v:1,text:`共 ${sl.length} 筆`+(sl.length>5?"，列出最近 5 筆":"")+"\n"+sl.slice(0,5).map(sline).join("\n"),st:OK,src:`內政部實價登錄，匯入日 ${D.meta.imported}`}:{text:"近 3 年沒有這個門牌的成交紀錄",st:NONE,src:"內政部實價登錄"});
  // 門牌點位比對：結果由 tools\build_geo.py 事先算好；接近邊界、同號多點或落在道路都標「待人工確認」
  const gs=geo();[["zone","使用分區"],["liq","土壤液化潛勢"],["geo","地質敏感區"]].forEach(([k,l])=>put(k,l,1,gs.no||gs[k]));
  // 4 買賣與稅
  const pr=num("price"),pk=num("park"),bp=st.over.ping?+st.over.ping.v/3.305785:ping,unit=calc("unit","每坪單價",4,bp>0?(pr-pk)/bp:NaN,x=>x.toFixed(1)+" 萬元／坪","（總價 − 車位價）÷ 坪數",lack(["price","park","barea"]));
  const t0=window.CPI,ty=num("py"),tm=num("pm"),row=t0&&t0.表[ty],cs=t0?`主計總處稅務專用表，民國 ${t0.年} 年 ${t0.月} 月指數`:"";
  const idx=put("cpi","物價指數",4,{...(!(ty>0&&tm>=1&&tm<=12)?{st:FILL,src:lack(["py","pm"])||"前次移轉年月有誤"}:!t0?{st:FILL,src:"缺物價指數檔，請查主計總處稅務專用表"}:row&&row[tm-1]?{v:row[tm-1],text:row[tm-1]+"%",st:OK,src:cs}:{text:"表中沒有這個年月",st:NONE,src:cs}),num:x=>x+"%"});
  const r=P.lvit({cur:lv,orig:num("orig"),idx,area:la,n:num("n"),d:num("d"),cost:num("cost"),months:num("py")>0&&num("pm")>0?P.months(num("py"),num("pm"),NY,NM):NaN,urban:v("urban")==="都市土地"}),tl=lack(["orig","n","d","py","pm","cost"])||(r.err?(isNaN(idx)?"物價指數待確認":"公告現值或宗地面積待確認"):""),ts="本機試算，土地稅法第 33、34 條",yn=x=>f(x)+" 元",z=k=>r.err?NaN:r[k];
  calc("t_now","申報移轉現值",4,z("now"),yn,"假設等於公告現值",tl);calc("t_base","前次移轉現值（指數調整後）",4,z("b"),yn,`輸入值 × 物價指數 ${idx}%`,tl);
  calc("t_gain","漲價總數額",4,r.err?NaN:Math.max(0,r.a),x=>yn(x)+(r.a>0?`，漲幅 ${(r.ratio*100).toFixed(1)}%`:""),G,tl);
  const tg=calc("t_gen","預估土地增值稅（一般用地）",4,z("general"),x=>yn(x)+(r.a>0?`，稅率 ${(r.rate*100).toFixed(0)}%${r.cut?`，持有減徵 ${r.cut*100}%`:""}`:""),ts,tl),tself=calc("t_self","預估土地增值稅（自用住宅）",4,z("self"),x=>yn(x)+(r.part?"，超過面積上限部分按一般用地":""),ts,tl);
  const lux=P.CBC.luxury;put("lux","高價住宅門檻",4,pr>0?{v:1,text:`買賣總價 ${wan(pr)}，${pr>=lux?"已達":"未達"}臺中市門檻 ${f(lux)} 萬元`,st:pr>=lux?ASK:OK,src:`央行規定 ${P.CBC.from} 生效版`}:{st:FILL,src:lack(["price"])});
  calc("ltv","申請金額占買賣總價",4,amt/pr*100,x=>x.toFixed(1)+"%",G,lack(["amt","price"]));
  // 5 成交案例
  cases(am/12,bp);const s=rev&&rev.stat;
  // 6 借戶
  const u=v("ubn"),sh=u.slice(-3),tu=`data/tax/${sh}.js`,tn=`財政部稅籍檔（僅公司組織） ${M.tax["日期"]}`;let c=null,cn;
  if(!P.ubn(u))cn={st:FILL,src:u?"統一編號有誤":lack(["ubn"])};else if(!data(tu))cn=wait(tu);else if(!(c=TAX[sh][u]))cn={text:"公司組織的營業中稅籍檔沒有此統編；可能是獨資或合夥，不代表歇業",st:NONE,src:tn};
  const co=(k,l,t)=>put(k,l,6,cn||(t(c)?{v:1,text:t(c),st:OK,src:tn}:{text:"檔案未載明",st:ASK,src:tn}));
  co("co","任職公司",c=>`${c[0]}（${c[1]}）`);co("co_state","稅籍狀態",()=>"營業中（列於營業中名冊）");co("co_cap","資本額、設立日期",c=>`${f(c[2])} 元，民國 ${+c[3].slice(0,3)} 年 ${+c[3].slice(3,5)} 月 ${+c[3].slice(5,7)} 日`);co("co_biz","行業",c=>c[4]);
  calc("dsr","負債收入比",6,num("inc")>0?(pay+num("debt"))/num("inc")*100:NaN,x=>x.toFixed(1)+"%"+(gr>0?"（以寬限期後月付計）":""),"（每月應繳 + 其他負債）÷ 收入",lack(["inc","debt"])||"每月應繳待算");
  const cb=P.cbc({buy:/購置/.test(v("use")),price:pr,loans:{"無":"0","1 戶":"1","2 戶以上":"2"}[v("loans")]||"",house:{"無":"0","有":"1"}[v("house")]||"",grace:gr}),cl=lack(["price","house","loans"]);
  put("cbc","央行條件",6,cb.na?{text:"非購置住宅，另依增貸規定確認",st:ASK,src:"央行問與答"}:cl?{st:FILL,src:cl}:{v:1,text:(cb.hit.length?`所填事實對應：${cb.hit.join("、")}`:"所填事實未對應到限制條件")+(cb.graceBad?"；依規定不得有寬限期，但本案填有寬限期":""),st:ASK,src:`央行規定 ${P.CBC.from} 生效版，查核日 ${P.CBC.checked}`});
  // 7 可貸上限：鑑估值、成數都由人員填，工具只做乘除
  const ap=num("appr"),tx=v("selfuse")==="是"?tself:tg,ded=v("ded")?(/重設/.test(v("ded"))?0:tx):NaN,w=x=>wan(Math.floor(x+1e-6));
  calc("apprltv","申請金額占鑑估值",7,amt/ap*100,x=>x.toFixed(1)+"%",G,lack(["amt","appr"]));
  const c1=calc("c1","擔保值",7,(ap-ded/1e4)*num("apct")/100,w,"（鑑估值 − 土地增值稅）× 行內成數，未扣前順位",lack(["appr","apct","ded"])||"土地增值稅待算");
  let c2=NaN;if(v("cap4")==="不適用成數上限")put("c2","央行成數",7,{v:Infinity,text:"人員確認：不適用成數上限",st:OK,src:"人員確認"});else c2=calc("c2","央行成數",7,v("cap4")?Math.min(ap,pr)*.4:NaN,w,"4 成 × 鑑估值與買賣總價較低者",lack(["cap4","appr","price"]));
  const pc=P.principal(num("inc")*num("dcap")/100-num("debt"),rate,yr,gr),c3=calc("c3","還款能力",7,pc===null?NaN:pc/1e4,w,"可負擔月付金回推本金",lack(["inc","debt","dcap","rate","yr","grace"])||"收入扣除負債後無餘額");
  const caps=[c1,c3,amt,...(v("cap4")==="不適用成數上限"?[]:[c2])],min=Math.min(...caps);
  X={amt:amt>0?wan(amt):"",term:yr>0?`${yr} 年，本息平均攤還，${isNaN(gr)?"寬限期待填":gr>0?`寬限期 ${gr} 年`:"無寬限期"}`:"",grace:isNaN(gr)?null:gr,rate:isNaN(rate)?"":rate,site:S&&lt?`臺中市${ld()}${v("sec")} ${v("lot").replace(/地號|號/g,"").trim()} 地號${LA?"（由門牌推估，待核對謄本）":""}`:"",deed:deed(),contract:"買賣契約"+(has("contractDate")?" "+v("contractDate"):"（日期待填）"),price:pr>0?wan(pr)+(isNaN(pk)?"，車位價待填":pk>0?`，含車位 ${wan(pk)}`:"，無車位"):"",appr:ap>0?wan(ap):"",inc:num("inc")>=0?yn(num("inc")):"",debt:num("debt")>=0?yn(num("debt")):"",
   credit:CREDIT.map((c,i)=>[c,v("cr"+i),v("cd"+i)]),creditSum:CREDIT.map((c,i)=>v("cr"+i)&&`${c}：${v("cr"+i)}`).filter(Boolean).join("；"),useText:/購置/.test(v("use"))?v("use"):/增貸/.test(v("use"))?"辦理原屋增貸或週轉":"（用途待填）",
   diff:s&&s.mid&&unit>0?`，較已選案例中位數 ${unit>=s.mid?"+":"-"}${Math.abs((unit/s.mid-1)*100).toFixed(1)}%`:"",cbc:cb,lux:f(lux),cbcFrom:P.CBC.from,cbcChecked:P.CBC.checked,taxKey:v("selfuse")==="是"?"t_self":"t_gen",
   caps:[...["c1","c2","c3"].map(k=>[I[k].label,I[k].src,I[k].text||"待填"]),["申請金額","借款人申請",amt>0?wan(amt):"待填"]],capMin:Number.isFinite(min)?`試算四項中的最低值為 ${w(min)}。此為算術結果，不是核貸金額。`:"資料未齊，未計算最低值。",demo:/^DEMO/.test(v("code"))};
}
/* 門牌統一寫法，要跟 tools\build_geo.py 的 norm 一致 */
const GEOKEY=s=>{s=s.normalize("NFKC").replace(/台/g,"臺").replace(/ㄧ/g,"一").replace(/[―-]/g,"之").replace(/\s+/g,"").replace(/^臺中市/,"");const d=s.match(/^(..?區)(?=.*號)/);if(d&&window.SECTIONS[d[1]])s=s.slice(d[1].length);s=s.replace(/^.{1,4}里\d+鄰/,"").replace(/(\d+)段/g,(m,n)=>+n>0&&+n<10?"一二三四五六七八九"[n-1]+"段":m);const m=s.match(/^.*?號/);return{dist:d&&window.SECTIONS[d[1]]?d[1]:"",key:m?m[0]:""}};
function geo(){const nd=lack(["dist","addr"]);if(nd)return{no:{st:FILL,src:nd}};const g=GEOKEY(v("addr"));if(!g.key)return{no:{st:FILL,src:"門牌要寫到「號」"}};if(g.dist&&g.dist!==v("dist"))return{no:{text:`門牌寫的是${g.dist}，與所選行政區不同`,st:ASK,src:"門牌坐標檔"}};
  const u=GP+"index.js";if(!data(u))return{no:wait(u)};const G=window.GEO,k=v("dist")+g.key;let h=0;for(const c of k)h=(h*31+c.codePointAt(0))>>>0;h%=G.shards;const w=`${GP}${h}.js`;if(!data(w))return{no:wait(w)};
  const src=t=>`${t}；門牌坐標 ${G.門牌}`,r=GEOA[h][k];if(r===undefined)return{no:{text:"門牌坐標檔沒有此門牌，無法比對",st:NONE,src:src("門牌點位比對")}};
  const R=[].concat(r).map(i=>G.res[i]),uq=l=>[...new Set(l)],mk=(text,ok,why,s)=>({v:1,text:text+(why.length?`\n${why.join("；")}`:""),st:why.length?ASK:ok,src:src(s)});
  const zi=uq(R.flatMap(x=>x[0])),zn=uq(zi.map(i=>G.zones[i][0])),nb=uq(R.flatMap(x=>x[1])).filter(x=>!zn.includes(x)),zy=[];if(zi.length>1)zy.push("點位對到多個分區");if(zn.some(x=>/道路|園道|人行|排水|河川|溝/.test(x)))zy.push("點位落在公共設施或水路，可能不是建物位置");if(nb.length)zy.push(`${G.near.zone} 公尺內另有：${nb.join("、")}`);
  const nonu=zi.some(i=>!G.zones[i][3]),zone=mk(zi.length?zi.map(i=>{const z=G.zones[i];return z[0]+(z[1]?`，${z[1]}`:"")+`（${z[2]}）`}).join("\n"):"圖資在此點沒有分區資料",zi.length?OK:NONE,zy,nonu?`國土管理署非都市土地使用分區圖 ${G.非都}`:"臺中市都市計畫圖 114 年版");
  const l=uq(R.map(x=>x[2])),ln=R.some(x=>x[3]),lt=x=>x>0?G.liq[x]:x<0?"分級重疊":"圖資在此點沒有分級資料",liq=mk(l.map(lt).join("、"),l[0]>0?OK:NONE,[...(l.length>1||l[0]<0?["點位對到多個分級"]:[]),...(ln?[`距分級邊界 ${G.near.liq} 公尺內`]:[])],`臺中市土壤液化潛勢圖 ${G.液化}`);
  const nm=m=>G.geo.filter((_,i)=>m>>i&1),gi=R.reduce((s,x)=>s|x[4],0),ge=R.reduce((s,x)=>s|x[5],0),sensitive=mk(gi?"位於"+nm(gi).join("、"):`未落在已匯入的 ${G.geo.length} 份公告範圍圖內`,gi?OK:NONE,[...(ge?[`距邊界 ${G.near.geo} 公尺內：${nm(ge).join("、")}`]:[]),...(R.some(x=>x[4]!==R[0][4])?["同號各點結果不同"]:[])],"地質調查及礦業管理中心公告範圍圖");
  return{zone,liq,geo:sensitive}}
/* 由地址帶出行政區、路段，以及同門牌成交紀錄的型態、完工年月；全形、樓層寫法先統一 */
const SAME="同門牌成交紀錄，請核對謄本",FLOOR=s=>s.normalize("NFKC").replace(/台/g,"臺").replace(/\s+/g,"").replace(/([一二三四五六七八九]?)十([一二三四五六七八九]?)樓/g,(m,a,c)=>(a?"一二三四五六七八九".indexOf(a)+1:1)*10+(c?"一二三四五六七八九".indexOf(c)+1:0)+"樓").replace(/([一二三四五六七八九])樓/g,(m,a)=>"一二三四五六七八九".indexOf(a)+1+"樓").replace(/[―-]/g,"之").replace(/^.*?號/,"");
let SX=null;function same(){const g=GEOKEY(v("addr"));if(!D||!g.key||!has("dist"))return null;if(!SX){SX={};D.rows.forEach(r=>{const d=D.dist[r[F.dist]],k=GEOKEY(d+D.road[r[F.road]]+r[F.addr]).key;if(k)(SX[d+k]=SX[d+k]||[]).push(r)});Object.values(SX).forEach(l=>l.sort((a,b)=>b[F.date]-a[F.date]))}return SX[v("dist")+g.key]||[]}
const sline=r=>`${dstr(r[F.date])}，${FLOOR(r[F.addr])||"整棟或未載樓層"}，${n1(C.ping(r))} 坪，總價 ${wan(Math.round(r[F.total]/1e4))}`+(r[F.park]&&!r[F.parkPrice]?"，車位未拆價":`，${n1(C.unit(r))} 萬元／坪`)+(r[F.note]?"，有備註":"");
let many=[];function locate(k){const a=st.auto,g=GEOKEY(v("addr")),set=(i,x)=>{if(x!==""&&(!has(i)||a[i])){$(i).value=x;a[i]=1}},wipe=l=>l.forEach(i=>{if(a[i]){$(i).value="";delete a[i]}});
  if(k==="addr"){const c=g.dist?[g.dist]:g.key?Object.keys(window.SECTIONS).filter(d=>roadsOf(d).some(r=>g.key.startsWith(r))):[];many=c.length>1?c:[];const old=v("dist");if(g.dist&&g.dist!==old){$("dist").value=g.dist;a.dist=1}else if(c.length===1)set("dist",c[0]);else wipe(["dist"]);if(old!==v("dist")){if(!has("ldist"))$("sec").value="";lists()}}
  if(a.lot){wipe(["sec","lot","ldist"]);lists()}wipe(["road","kind","cy","cm","barea"]);const m=roadsOf().filter(r=>g.key.startsWith(r)||v("addr").replace(/台/g,"臺").includes(r)).sort((x,y)=>y.length-x.length)[0];if(m)set("road",m);
  const l=same();if(!l||!l.length)return;const one=x=>{const s=[...new Set(l.map(r=>r[x]).filter(y=>y!==0||x===F.type))];return s.length===1?s[0]:null},t=one(F.type),b=one(F.built);
  if(t!==null&&KINDS.includes(D.type[t]))set("kind",D.type[t]);if(b){set("cy",Math.floor(b/100)-1911);set("cm",b%100)}
  const w=FLOOR(v("addr")),x=l.filter(r=>FLOOR(r[F.addr])===w&&r[F.units]===1&&(w||D.type[r[F.type]]==="透天厝"))[0];if(x)set("barea",Math.round(x[F.net]*100)/100)}
/* 由門牌找地號：只列候選，由人選；結果由 tools\build_lot.py 事先算好 */
function lotBox(){const g=GEOKEY(v("addr"));if(!LP||!g.key||!has("dist"))return"";const u=LP+"index.js";if(!data(u))return L[u]==="bad"?"":"<p class=\"note\">地號候選讀取中</p>";
  const G=window.LOT,k=v("dist")+g.key;let h=0;for(const c of k)h=(h*31+c.codePointAt(0))>>>0;h%=G.shards;const w=`${LP}${h}.js`;if(!data(w))return"<p class=\"note\">地號候選讀取中</p>";
  const s=LOTA[h][k];if(!s)return'<p class="note">這個門牌找不到地號候選，請查謄本或權狀。</p>';
  const [near,sold]=s.split("|").map(x=>x?x.split(";").map(y=>{const[a,m,n,q]=y.split(".").map(Number),[d,t]=G.secs[a];return{d,t,lot:m+(n?"-"+n:""),key:String(m).padStart(4,"0")+String(n).padStart(4,"0"),q}}):[]),
   area=x=>{const S=(window.SECTIONS[x.d]||[]).find(y=>y[0]===x.t);if(!S)return"—";const M=window.META.land,lu=`data/land/${M.shards?S[2]%M.shards:S[2]}.js`;if(!data(lu))return"讀取中";const r=LAND[S[2]][x.key];return r&&r[0]?f(r[0])+" ㎡":"—"},
   tb=(l,c,fn)=>`<div class="tw"><table><thead><tr><th>土地</th><th>${c}</th><th>宗地面積</th><th></th></tr></thead><tbody>${l.map(x=>`<tr><td>${esc(x.d+x.t)} ${x.lot} 地號</td><td>${fn(x)}</td><td>${area(x)}</td><td class="bt">${ld()===x.d&&v("sec")===x.t&&P.lot(v("lot"))===x.key?"使用中":`<button data-a="lot" data-k="${esc([x.d,x.t,x.lot].join("|"))}">填入這筆</button>`}</td></tr>`).join("")}</tbody></table></div>`,
   T=Object.entries(G.test).map(([t,q])=>`${t}排第一的對 ${q[1]}%、正確地號在這 5 筆內 ${q[2]}%`).join("；");
  return`<details open><summary>由地址找到的地號候選（待人工確認）</summary>${sold&&sold.length?`<p><b>這個門牌成交時登記的地號</b>（近 3 年實價登錄，優先參考）</p>${tb(sold,"成交筆數",x=>x.q+" 筆")}`:""}${near.length?`<p><b>門牌附近的土地</b>（依位置與面積推估）</p>${tb(near,"門牌到宗地中心",x=>x.q+" 公尺")}<p class="note">用有成交紀錄的門牌回測：${T}。</p>`:""}<p class="note">工具不會自動選。大樓、社區常有多筆地號，隔壁地號也可能排在前面，請核對謄本或權狀。</p></details>${st.auto.lot===1?'<p class="msg">目前的地號由門牌推估，公告現值與面積都要確認後才會計算。<button data-a="lotok">已核對謄本，地號正確</button></p>':""}`}
const deed=()=>"謄本"+(has("deedDate")?" "+v("deedDate"):"（日期待填）");

/* ── 成交案例：沿用「成交案例篩選」的規則與資料 ── */
let CK="";function cases(age,ping){res=rev=null;$("cmsg").textContent="";if(!D||!C)return;
  const q={code:"X",dist:D.dist.indexOf(v("dist")),type:D.type.indexOf(v("kind")),presale:v("presale")!=="一般成交",ping,age:isNaN(age)?null:age,road:has("road")?D.road.indexOf(road()):-1,scope:v("scope")==="同路段"?"road":"dist",types:st.types.map(t=>D.type.indexOf(t))};
  const er=C.validate(q);if(!has("dist")||!has("kind")||er.length){$("cmsg").textContent="先完成："+[!has("dist")&&"行政區",!has("kind")&&"建物型態",!(ping>0)&&"建物面積",isNaN(age)&&"完工年月",q.scope==="road"&&q.road<0&&"路段（或改同行政區）"].filter(Boolean).join("、");return}
  res=C.search(D,q,Q,{special:window.SPECIAL_WORDS,presale:window.PRESALE_WORDS},today);rev=C.review(res,st.picks,Q)}
const relaxed=()=>v("scope")==="同行政區"||st.types.length>0,addrOf=r=>D.dist[r[F.dist]]+D.road[r[F.road]]+r[F.addr];
function caseOut(){if(!res)return{cond:"尚未篩選。",rows:[],sum:""};const s=rev.stat;
  return{cond:`條件：${v("dist")}${v("scope")==="同路段"?road():"（同行政區）"}，${[v("kind"),...st.types].join("＋")}，${v("presale")}，${Q.成交年數上限.值} 年內，坪數差 ${Q.坪數差上限.值}% 內，屋齡差 ${Q.屋齡差上限.值} 年內。候選 ${res.stat.n} 筆，中位數 ${n1(res.stat.mid)} 萬元／坪；由人員勾選 ${s.n} 筆。${relaxed()?`放寬理由：${v("why")||"【人工填寫】"}。`:""}來源：內政部實價登錄，最新成交日 ${dstr(D.meta.latest)}，匯入日 ${D.meta.imported}。`,
   rows:rev.sel.map((x,i)=>{const r=x.r;return[i+1,addrOf(r),D.type[r[F.type]],dstr(r[F.date]),n1(x.ping),Math.round(x.age),`${C.floorText(r[F.floor])}／${C.floorText(r[F.floors])}`,n1(x.unit),x.warn.join("；")||"無",st.picks[r[F.id]].why||(x.warn.length?"【人工填寫】":"—")]}),
   sum:s.n?`可比案例 ${s.n} 筆，單價 ${n1(s.min)}~${n1(s.max)} 萬元／坪，中位數 ${n1(s.mid)}${rev.enough?"":`（不足 ${rev.need} 筆）`}`:""}}

/* ── 缺漏清單 ── */
function gaps(){const g=[];Object.values(I).forEach(i=>{if(i.k==="t_self"&&v("selfuse")!=="是"||i.k==="same")return;if(!i.done)g.push([i.step,"r-"+i.k,`${i.label}：${i.st}${i.text?"，"+i.text:""}${i.st===FILL&&i.src?`（${i.src}）`:""}`]);else if(i.moved&&i.mod)g.push([i.step,"r-"+i.k,`${i.label}：人工修改後，原值已變成 ${i.auto||"空白"}，請再確認`])});
  const blank=(s,ks)=>ks.forEach(k=>{if(!has(k))g.push([s,k,`${LAB[k]}：${FILL}`])});blank(1,["addr","code"]);blank(2,["deedDate"]);blank(3,["lien"]);blank(4,["contractDate","selfuse"]);
  if(!res||!rev.stat.n)g.push([5,"scope","可比案例：尚未勾選"]);else{if(!rev.enough)g.push([5,"scope",`可比案例：只有 ${rev.stat.n} 筆，未達 ${rev.need} 筆`]);if(rev.missing)g.push([5,"cands",`可比案例：${rev.missing} 筆有提醒但未選理由`]);if(rev.biased)g.push([5,"cands",`可比案例：已選中位數比候選${rev.bias>0?"高":"低"} ${Math.abs(rev.bias).toFixed(1)}%，請確認沒有偏向挑選`])}
  if(relaxed()&&!has("why"))g.push([5,"why","放寬範圍或型態的理由：人工填寫"]);
  CREDIT.forEach((c,i)=>{if(!has("cr"+i)||!has("cd"+i))g.push([6,has("cr"+i)?"cd"+i:"cr"+i,`${c}：${FILL}${has("cr"+i)?"（查詢日期）":""}`])});blank(7,OPS.map(x=>x[0]));
  g.push([7,"","簽案：借款人、授信科目、核定利率、保證人、法規確認、擬辦，請在初稿內填寫"]);return g.sort((a,b)=>a[0]-b[0])}

/* ── 畫面 ── */
const BC={[OK]:"b1",[ASK]:"b2",[NONE]:"b3",[FILL]:"b4"};
function draw(){
  const keep=edit&&$("ev")?$("ev").value:null;
  STEPS.forEach((_,n)=>{const l=Object.values(I).filter(i=>i.step===n+1),box=$("t"+(n+1));if(!box)return;
    box.innerHTML=l.length?`<table><thead><tr><th>帶入欄位</th><th>內容</th><th>狀態</th><th>來源與日期</th><th></th></tr></thead><tbody>${l.map(i=>{const o=st.over[i.k];
      return `<tr id="r-${i.k}"><td>${esc(i.label)}</td><td>${edit===i.k?`<input id="ev" aria-label="${esc(i.label)}" value="${esc(keep!==null?keep:o?o.v:i.num&&Number.isFinite(i.v)?i.v:i.text)}"><div id="ee" class="ng"></div>`:esc(i.text||"—").replace(/\n/g,"<br>")+(i.mod?`<div class="old">原值：${esc(i.auto)}</div>`:"")}</td><td>${o?`<span class="bd b5">${o.c?"人員已確認":i.mod?"人工修改":"人工填寫（已填）"}</span>`:`<span class="bd ${BC[i.st]}">${i.st}</span>`}</td><td class="sm">${esc(i.src)}</td><td class="bt">${edit===i.k?`<button data-a="save" data-k="${i.k}">儲存</button><button data-a="stop">取消</button>`:`<button data-a="edit" data-k="${i.k}">${i.done||i.text?"修改":"填寫"}</button>${!o&&i.cf?`<button data-a="ok" data-k="${i.k}">確認無誤</button>`:""}${o?`<button data-a="undo" data-k="${i.k}">還原</button>`:""}`}</td></tr>`}).join("")}</tbody></table>`:""});
  ALL.forEach(k=>$(k).classList.toggle("bad",E.some(x=>x[0]===k)));
  const g=gaps();$("errs").innerHTML=E.length?`<div class="msg red"><b>要先修正才能產出：</b><ul>${E.map(x=>`<li><a href="#${x[0]}">${esc(x[1])}</a></li>`).join("")}</ul></div>`:"";
  $("gaps").innerHTML=`<details open><summary>缺漏清單：${g.length} 項（不阻擋產出，初稿會留白或標示）</summary>${STEPS.map((s,n)=>{const l=g.filter(x=>x[0]===n+1);return l.length?`<b>${n+1} ${s[0]}</b><ul>${l.map(x=>`<li>${x[1]?`<a href="#${x[1]}">${esc(x[2])}</a>`:esc(x[2])}</li>`).join("")}</ul>`:""}).join("")}</details>`;
  STEPS.forEach((_,n)=>{const c=g.filter(x=>x[0]===n+1).length,b=$("nav"+(n+1));b.textContent=c?` ${c}`:" ✓"});
  $("make").disabled=E.length>0||busy();stale();tabs();return g.length}
function drawCases(){const box=$("cands");$("cst").innerHTML="";$("rt").innerHTML=has("kind")?`<span>加入其他型態：</span>${KINDS.filter(k=>k!==v("kind")).map(k=>`<label class="ck"><input type="checkbox" value="${k}" ${st.types.includes(k)?"checked":""}> ${k}</label>`).join("")}`:"";
  if(!res){box.innerHTML="";return}caseStat();const l=res.cands.filter((c,i)=>i<60||(st.picks[c.r[F.id]]||{}).on),ex=Object.entries(res.excluded).sort((a,b)=>b[1].length-a[1].length);
  box.innerHTML=`<p class="note">顯示 ${l.length} 筆，共 ${res.cands.length} 筆，最接近標的在前。已排除 ${f(ex.reduce((s,x)=>s+x[1].length,0))} 筆：${ex.map(([k,x])=>`${esc(k)} ${f(x.length)}`).join("、")||"無"}。</p>`+(l.length?`<div class="tw cl"><table><thead><tr>${["選","門牌","成交日","單價<br>萬元／坪","坪數","屋齡","樓層","總價<br>萬元","提醒","理由"].map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${l.map(c=>{const r=c.r,p=st.picks[r[F.id]]||{};return `<tr class="${p.on?"on":""}" data-id="${esc(r[F.id])}"><td><input type="checkbox" ${p.on?"checked":""} aria-label="選取 ${esc(addrOf(r))}"></td><td class="ad">${esc(addrOf(r))}</td><td>${dstr(r[F.date])}</td><td><b>${n1(c.unit)}</b></td><td>${n1(c.ping)}</td><td>${Math.round(c.age)}</td><td>${esc(C.floorText(r[F.floor]))}／${esc(C.floorText(r[F.floors]))}</td><td>${f(Math.round(r[F.total]/1e4))}</td><td class="wn">${c.warn.map(esc).join("<br>")}</td><td><select aria-label="理由"><option value="">${c.warn.length?"有提醒，請選理由":"—"}</option>${window.REASONS.map(x=>`<option ${x===p.why?"selected":""}>${esc(x)}</option>`).join("")}</select></td></tr>`}).join("")}</tbody></table></div>`:"<p>沒有符合條件的案例。工具不會自動放寬，請自行決定範圍或型態。</p>")}
function caseStat(){const s=rev.stat,a=res.stat,lost=Object.keys(st.picks).filter(k=>st.picks[k].on).length-s.n,cd=(t,x)=>`<div class="card"><span>${t}</span><b>${x}</b></div>`;
  $("cst").innerHTML=`<div class="cards">${cd("候選案例",a.n+" 筆")+cd("候選中位數（萬元／坪）",n1(a.mid))+cd("已選案例",s.n+" 筆")+cd("已選中位數（萬元／坪）",n1(s.mid))}</div>`+(lost>0?`<p class="msg">${lost} 筆先前勾選的案例不符目前條件，不計入。</p>`:"")}
const snap=()=>JSON.stringify([ALL.map(v),st]);
function stale(){const x=made&&made!==snap();$("stale").hidden=!x;$("copy").disabled=$("doc").disabled=!!x}
function save(){try{sessionStorage.setItem(KEY,JSON.stringify({f:Object.fromEntries(ALL.map(k=>[k,$(k).value])),st,b:window.META.built}))}catch(e){}}
let KC="",LB="";function run(){errors();compute();const k=JSON.stringify(["dist","kind","barea","cy","cm","scope","road","presale"].map(v).concat(st.types,st.over.ping?st.over.ping.v:""));if(k!==KC){KC=k;drawCases()}else if(res)caseStat();const n=draw(),ak=Object.keys(st.auto).filter(k=>!["sec","lot","ldist"].includes(k));$("amsg").textContent=many.length&&!has("dist")?`這條路在 ${many.join("、")} 都有，請選行政區。`:ak.length?`已由地址帶出：${ak.map(k=>LAB[k]).join("、")}。請核對後再用。`:"";const lb=lotBox();if(lb!==LB){LB=lb;$("lots").innerHTML=lb}save();drawSources();return n}
/* 初稿區：沒產出時說明要做什麼，已產出時說明目前看的是哪一份 */
function tabs(){["p1","p2"].forEach(i=>$(i).hidden=!made||i!==cur);document.querySelectorAll("#tabs button").forEach(b=>b.className=b.dataset.p===cur?"":"b");const n=cur==="p1"?"徵信報告初稿":"簽案初稿";$("acts").hidden=!made;$("make2").hidden=!!made;$("tip").textContent=made?`目前顯示：${n}。內容在下方，可直接點進去修改，再複製、下載或列印。`:E.length?`${n}還沒產出。有 ${E.length} 項輸入要先修正：${E.map(x=>x[1]).join("；")}`:busy()?`${n}還沒產出。資料讀取中，請稍候。`:`${n}還沒產出，按「現在產出」就會顯示。沒填的欄位會留白。`}
/* 資料日期與期限。各圖資沒有固定更新日，所以看「多久沒去官網確認」 */
function sources(){const M=window.META,G=window.GEO,late=(d,n)=>(today-new Date(d+"T00:00:00"))/864e5>n,g=window.CPI?(NY-CPI.年)*12+NM-CPI.月:99,map=(n,d)=>[n,d,"每半年確認有無新版",G?late(G.built,180):false,"手動"];
  return[["公告土地現值",`${M.land["年度"]} 年`,"每年 1 月 1 日換新",NY!==M.land["年度"],"手動"],["實價登錄",D?`成交至 ${dstr(D.meta.latest)}`:"沒有資料","官方每 10 天，建議每月",!D||C.days(C.toDate(D.meta.latest),today)>Q.資料過舊提醒.值,"更新程式"],["稅籍登記",M.tax["日期"],"官方每日，建議每月",late(M.tax["日期"],45),"更新程式"],["物價指數",window.CPI?`民國 ${CPI.年} 年 ${CPI.月} 月`:"沒有資料","每月",g>2||(g===2&&today.getDate()>10),"更新程式"],["污染場址",M.sites?M.sites["日期"]:"尚未取得","建議每月",!!M.sites&&late(M.sites["日期"],45),"手動"],...(G?[map("門牌坐標",G.門牌),map("都市計畫圖",G.分區),map("非都市土地使用分區",G.非都),map("土壤液化",G.液化),map("地質敏感區",G.地質)]:[]),...(LP&&window.LOT?[["地號候選（宗地中心點）",LOT.日期,"每半年確認有無新版",late(LOT.built,180),"手動"]]:[]),["央行房貸規定",`${P.CBC.from} 生效，${P.CBC.checked} 查核`,"每季查核",late(P.CBC.checked,90),"人工確認"]]}
function drawSources(){const l=sources(),x=l.filter(r=>r[3]).map(r=>r[0]);$("due").innerHTML=x.length?`<p class="msg red"><b>${x.length} 種資料該更新或確認：</b>${x.map(esc).join("、")}。<a href="#src">看資料日期</a></p>`:"";$("src").innerHTML=`<table><thead><tr>${["資料","資料日期","更新頻率","狀態","更新方式"].map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${l.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td><span class="bd ${r[3]?"b4":r[1]==="尚未取得"?"b3":"b1"}">${r[3]?"該更新或確認":r[1]==="尚未取得"?"尚未取得":"在期限內"}</span></td><td>${r[4]}</td></tr>`).join("")}</tbody></table>`}
const lose=()=>!edited||confirm("初稿裡手動修改的內容會消失，要繼續嗎？");

function lists(){$("l-sec").innerHTML=(window.SECTIONS[ld()]||[]).map(x=>`<option value="${esc(x[0])}">`).join("");$("l-road").innerHTML=roadsOf().map(x=>`<option value="${esc(x)}">`).join("")}
function build(){
  const fld=([k,l,t,o])=>`<label>${l}${t==="s"?`<select id="${k}"><option value="">${k in DEF?"請選擇":"待填"}</option>${o.map(x=>`<option>${esc(x)}</option>`).join("")}</select>`:`<input id="${k}" autocomplete="off" ${t==="d"?'type="date"':"ni".includes(t)?`inputmode="${t==="n"?"decimal":"numeric"}"`:""} ${o?`placeholder="${o}"`:""} ${k==="sec"||k==="road"?`list="l-${k}"`:""} maxlength="100">`}</label>`;
  const note={1:"只有地址也能開始。填到「號」就會帶出行政區、使用分區、土壤液化、地質敏感區，以及同門牌的成交紀錄。只用門牌點位判斷，建物跨不同分區時請以都市計畫證明等文件為準。",2:"不知道地號時，下面會依地址列出候選，選一筆填入後要核對謄本；也可以先留白。地號寫在謄本或權狀上，也可到「地籍圖資網路便民服務系統」（easymap.land.moi.gov.tw）查。一次一筆地號，多筆地號請分次查詢，再在初稿合併。污染場址只用地號比對。",4:"物價指數依前次移轉年月自動帶入。官方公布後 3 個月內可能修正，申報時以稅捐機關採用的為準。",5:"規則與「成交案例篩選」相同。工具不自動挑選，請自行勾選至少 3 筆。",3:"同門牌有成交紀錄時，會先帶入型態與完工年月；同一戶有紀錄時也帶入面積。這些都標「待人工確認」，請核對謄本。",7:"鑑估值、成數與評述都由人員填寫。工具不估價，也不提供核貸建議。"};
  $("steps").innerHTML=STEPS.map(([t,fs],i)=>{const n=i+1;return `<section id="s${n}"><h2>${n}. ${t}</h2>${note[n]?`<p class="note">${note[n]}</p>`:""}<div class="g">${fs.map(fld).join("")}</div>${n===1?'<p id="amsg" class="ok" role="status"></p>':""}${n===2?'<div id="lots"></div>':""}${n===5?'<div id="rt" class="rt"></div><p id="cmsg" class="note"></p><div id="cst"></div><div id="cands"></div>':""}${n===6?`<h3>信用查詢（人工查詢後填寫）</h3><div class="cr">${CREDIT.map((c,j)=>`<label>${c}<span><input id="cr${j}" placeholder="結果" maxlength="100" autocomplete="off"><input id="cd${j}" type="date" aria-label="${c}查詢日期"></span></label>`).join("")}</div>`:""}<div class="tw it" id="t${n}"></div>${n===7?`<details><summary>評述（可留白，產出後再填）</summary><div class="ops">${OPS.map(([k,l])=>`<label>${l}<textarea id="${k}" rows="2" maxlength="1000"></textarea></label>`).join("")}</div></details><div id="errs"></div><div id="gaps"></div><button id="make">產出徵信報告與簽案初稿</button>`:""}</section>`}).join("");
  ["dist","ldist"].forEach(k=>$(k).innerHTML=`<option value="">${k==="dist"?"請選擇":"與門牌相同"}</option>`+Object.keys(window.SECTIONS).map(x=>`<option>${esc(x)}</option>`).join(""));$("nav").innerHTML=STEPS.map((s,i)=>`<a href="#s${i+1}">${i+1} ${s[0]}<i id="nav${i+1}"></i></a>`).join("");reset()}
function reset(){ALL.forEach(k=>$(k).value=DEF[k]||"");st={over:{},picks:{},types:[],auto:{}};edited=false;made="";edit="";$("p1").innerHTML=$("p2").innerHTML="";lists()}
const DEMO={code:"DEMO-01",amt:"900",yr:"30",grace:"0",rate:"2.5",dist:"中區",sec:"繼光段一小段",lot:"1",n:"1",d:"10",py:"107",pm:"12",orig:"40000",addr:"成功路300號8樓",kind:"住宅大樓",barea:"115.7",cy:"107",cm:"12",price:"1250",park:"150",cost:"0",scope:"同行政區",house:"無",loans:"無"};

function init(){$("ver").textContent=VER;const M=window.META,bad=(t)=>{$("alert").innerHTML+=`<p class="msg red">${esc(t)}</p>`};
  if(!M||!window.SECTIONS)return bad("找不到資料檔，");if(!D||!C||!Q)bad("找不到「成交案例篩選_試用版」資料夾，第 5 步無法使用。請重新整理頁面。");
  const t=P.selftest(),c=C?C.selfTest():[],cb=c.filter(x=>!x[1]).map(x=>x[0]).concat(t.bad);$("test").innerHTML=cb.length?`<span class="ng">自我檢查未通過：${esc(cb.join("、"))}。請停止使用。</span>`:`<span class="ok">自我檢查：${t.n+c.length} 項全部通過</span>`;if(cb.length)bad("自我檢查未通過，請停止使用。");
  $("meta").textContent=`臺中市｜公告現值 ${M.land["年度"]} 年｜稅籍 ${M.tax["日期"]}｜實價登錄至 ${D?dstr(D.meta.latest):"—"}｜污染場址 ${M.sites?M.sites["日期"]:"尚未取得"}`;
  if(NY!==M.land["年度"])bad(`公告土地現值還是 ${M.land["年度"]} 年版，今年是 ${NY} 年。更新前，現值與土地增值稅都會標「待人工確認」，請不要直接使用。`);if(!window.CPI)bad("找不到物價指數檔。");
  data(GP+"index.js");if(LP)data(LP+"index.js");
  build();try{const s=JSON.parse(sessionStorage.getItem(KEY));if(s&&s.b===M.built){ALL.forEach(k=>{if(k in s.f)$(k).value=s.f[k]});st={auto:{},...s.st};lists()}}catch(e){}
  $("steps").addEventListener("input",e=>{const k=e.target.id;if(!ALL.includes(k))return;delete st.auto[k];if(["sec","lot","ldist"].includes(k))["sec","lot","ldist"].forEach(x=>delete st.auto[x]);if(k==="dist"){many=[];$("road").value="";if(!has("ldist"))$("sec").value="";lists()}if(k==="ldist"){$("sec").value="";lists()}if(k==="kind")st.types=st.types.filter(t=>t!==v("kind"));if(k==="addr"||k==="dist")locate(k);run()});
  $("rt").addEventListener("change",()=>{st.types=[...document.querySelectorAll("#rt input:checked")].map(x=>x.value);run()});
  $("cands").addEventListener("change",e=>{const tr=e.target.closest("tr");if(!tr)return;const p=st.picks[tr.dataset.id]=st.picks[tr.dataset.id]||{};if(e.target.type==="checkbox")p.on=e.target.checked;else p.why=e.target.value;if(!p.on&&!p.why)delete st.picks[tr.dataset.id];tr.classList.toggle("on",!!p.on);run()});
  $("steps").addEventListener("click",e=>{const b=e.target.closest("button[data-a]");if(!b)return;const k=b.dataset.k,a=b.dataset.a;
    if(a==="save"){const x=$("ev").value.trim(),y=x.replace(/,/g,"");if(!x||(I[k].num&&!/^\d+(\.\d+)?$/.test(y))||P.pii(x)){$("ee").textContent=!x?"請填內容":P.pii(x)?"疑似個資，請移除":"請只填數字";return}st.over[k]={v:I[k].num?y:x,base:I[k].auto}}
    if(a==="lot"){const[d,s,l]=k.split("|");["larea","lval","site","lshare"].forEach(x=>delete st.over[x]);$("ldist").value=d===v("dist")?"":d;lists();$("sec").value=s;$("lot").value=l;["sec","lot",...(d===v("dist")?[]:["ldist"])].forEach(x=>st.auto[x]=1);run();return}if(a==="lotok"){["sec","lot","ldist"].forEach(x=>{if(st.auto[x])st.auto[x]=2});run();return}if(a==="ok")st.over[k]={v:I[k].num?I[k].v:I[k].auto,base:I[k].auto,c:1};if(a==="undo")delete st.over[k];edit=a==="edit"?k:"";run();if(edit)$("ev").focus()});
  $("make").onclick=()=>{if(!lose())return;const n=run();if(E.length||busy())return;const c=caseOut(),x={...X,it:k=>I[k],v,cases:c,gaps:n};$("p1").innerHTML=DRAFT.credit(x);$("p2").innerHTML=DRAFT.memo(x);edited=false;made=snap();stale();tabs();$("out").scrollIntoView()};
  document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>{cur=b.dataset.p;$("msg").textContent="";tabs();$(made?cur:"tip").scrollIntoView({block:made?"start":"center"})});$("make2").onclick=()=>{if(E.length){$("errs").scrollIntoView({block:"center"});return}$("make").click()};
  ["p1","p2"].forEach(i=>$(i).addEventListener("input",()=>edited=true));
  $("demo").onclick=()=>{if(!lose())return;reset();Object.entries(DEMO).forEach(([k,x])=>$(k).value=x);lists();run()};$("clear").onclick=()=>{if(!confirm("要清除全部輸入與初稿嗎？"))return;reset();sessionStorage.removeItem(KEY);run()};
  $("copy").onclick=()=>{const g=document.createRange();g.selectNodeContents($(cur));const s=getSelection();s.removeAllRanges();s.addRange(g);const ok=document.execCommand("copy");s.removeAllRanges();$("msg").textContent=ok?"已複製，可貼到 Word":"複製失敗，請手動選取"};
  $("doc").onclick=()=>{const h=`<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>@page{size:21cm 29.7cm;margin:2cm}body,td,th{font-family:"Microsoft JhengHei";font-size:10.5pt}h2{font-size:16pt}h3{font-size:13pt}table{border-collapse:collapse;width:100%}</style></head><body>${$(cur).innerHTML}</body></html>`,a=document.createElement("a");a.href=URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF)+h],{type:"application/msword"}));a.download=`${v("code")||"未命名"}_${cur==="p1"?"徵信報告":"簽案"}初稿_${C?C.ymd(new Date()):""}.doc`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);$("msg").textContent="已下載"};
  $("print").onclick=()=>print();run()}
init();