/* 財務欄位與比率公式。純計算，不碰畫面。
   改公式時：改 版本 與 生效日，並確認頁尾自我檢查全部通過。舊案件檔會用版本找出差異。 */
(function(g){
const FORM={版本:"1.0",生效日:"2026-12-24",來源:"一般財務分析定義；行內定義不同時以行內為準",日數:365};
/* 三年報表欄位：[代號, 名稱, 類別, 是否必填]。留白＝資料不足，不會當成 0；真的是 0 要填 0 */
const FIELDS={版本:"1.0",欄位:[
["cash","現金及約當現金","資產",1],["ar","應收票據及帳款","資產",1],["inv","存貨","資產",1],["oca","其他流動資產","資產",1],["nca","非流動資產","資產",1],
["stb","短期借款","負債及權益",1],["ap","應付票據及帳款","負債及權益",1],["cpl","一年內到期長期借款","負債及權益",1],["ocl","其他流動負債","負債及權益",1],["ltb","長期借款","負債及權益",1],["onl","其他非流動負債","負債及權益",1],["eq","權益總計","負債及權益",1],
["rev","營業收入","損益",1],["cogs","營業成本","損益",1],["opex","營業費用","損益",1],["int","利息費用","損益",1],["pre","稅前淨利","損益",1],["net","稅後淨利","損益",1],["dep","折舊及攤銷","損益",1],
["ta0","資產總計（報表原列，核對用）","選填",0],["pur","進貨額","選填",0],["due","當年度應償長期借款本金","選填",0]]};
const ok=Number.isFinite,NEG=["eq","pre","net","oca","ocl","onl","opex"];   // 可以是負數的欄位
const num=s=>{s=String(s==null?"":s).normalize("NFKC").trim().replace(/[,\s]/g,"");if(s==="")return NaN;const m=/^\((\d+(?:\.\d+)?)\)$/.exec(s);if(m)return -m[1];return /^[-−–]?\d+(\.\d+)?$/.test(s)?+s.replace(/[−–]/,"-"):null};   // null＝格式錯
const sum=y=>({...y,ca:y.cash+y.ar+y.inv+y.oca,ta:y.cash+y.ar+y.inv+y.oca+y.nca,cl:y.stb+y.ap+y.cpl+y.ocl,tl:y.stb+y.ap+y.cpl+y.ocl+y.ltb+y.onl,bd:y.stb+y.cpl+y.ltb,gp:y.rev-y.cogs,op:y.rev-y.cogs-y.opex,oth:y.pre-(y.rev-y.cogs-y.opex)+y.int});
const no=(t,n)=>({v:NaN,text:t,note:n||""}),val=(v,f,n)=>({v,text:f(v),note:n||""});
const P1=x=>(x*100).toFixed(1)+"%",X2=x=>x.toFixed(2),D1=x=>x.toFixed(1);
const div=(a,b,f,n)=>!ok(a)||!ok(b)?no("資料不足"):b<=0?no("無法計算","分母為零或負數"):val(a/b,f,n);
/* 餘額：期末，或期初期末平均；平均但沒有前一年時用期末並註明 */
const bal=(k,c,p,o)=>o.avg?(p&&ok(p[k])?[(c[k]+p[k])/2,""]:[c[k],"期末估算"]):[c[k],""];
const days=(k,den,c,p,o,n)=>{const[b,m]=bal(k,c,p,o);return div(b*FORM.日數,den,D1,[m,n].filter(Boolean).join("；"))};
const RATIO=[
["cur","流動比率","流動資產 ÷ 流動負債",c=>div(c.ca,c.cl,P1)],
["qk","速動比率","（現金 + 應收）÷ 流動負債",c=>div(c.cash+c.ar,c.cl,P1)],
["debt","負債比率","負債總計 ÷ 資產總計",c=>{const r=div(c.tl,c.ta,P1);if(c.eq<0)r.note="權益為負";return r}],
["icr","利息保障倍數","（稅前淨利 + 利息費用）÷ 利息費用",c=>c.int===0?no("無利息費用"):div(c.pre+c.int,c.int,X2)],
["gm","毛利率","（營業收入 − 營業成本）÷ 營業收入",c=>div(c.gp,c.rev,P1)],
["om","營業利益率","營業利益 ÷ 營業收入",c=>div(c.op,c.rev,P1)],
["nm","稅後淨利率","稅後淨利 ÷ 營業收入",c=>div(c.net,c.rev,P1)],
["dar","應收帳款週轉天數","應收 ÷ 營業收入 × 365",(c,p,o)=>days("ar",c.rev,c,p,o)],
["dinv","存貨週轉天數","存貨 ÷ 營業成本 × 365",(c,p,o)=>days("inv",c.cogs,c,p,o)],
["dap","應付帳款週轉天數","應付 ÷ 進貨額 × 365；沒有進貨額時用營業成本",(c,p,o)=>ok(c.pur)?days("ap",c.pur,c,p,o,"用進貨額"):days("ap",c.cogs,c,p,o)],
["ccc","現金轉換循環（天）","應收天數 + 存貨天數 − 應付天數",(c,p,o,r)=>ok(r.dar.v+r.dinv.v+r.dap.v)?val(r.dar.v+r.dinv.v-r.dap.v,D1,r.dar.note):no([r.dar,r.dinv,r.dap].some(x=>x.text==="資料不足")?"資料不足":"無法計算")],
["dsc","償債保障比率","（稅後淨利 + 折舊 + 利息）÷（應償本金 + 利息）；沒填應償本金時，用前一年底的一年內到期長期借款",(c,p)=>{const s=!ok(c.due),d=s?(p?p.cpl:NaN):c.due;if(s&&!p)return no("不計算","缺前一年度");if(!ok(d)||!ok(c.net+c.dep+c.int))return no("資料不足");return d+c.int===0?no("無應償本息"):div(c.net+c.dep+c.int,d+c.int,X2,s?"簡化算法":"")}]];
function ratios(ys,o){const s=ys.map(sum);return s.map((c,i)=>{const r={};RATIO.forEach(([k,,,f])=>r[k]=f(c,i?s[i-1]:null,o,r));return r})}
/* 報表核對：只提示，不改數字 */
function check(ys,names){const out=[];ys.map(sum).forEach((c,i)=>{const n=names[i],T=Math.max(1,Math.abs(c.ta)*.0005);
 if(ok(c.ta)&&ok(c.tl+c.eq)&&Math.abs(c.ta-c.tl-c.eq)>T)out.push([i,`${n}：資產 ${f0(c.ta)} 與負債加權益 ${f0(c.tl+c.eq)} 不相等，差 ${f0(c.ta-c.tl-c.eq)}`]);
 if(ok(c.ta0)&&ok(c.ta)&&Math.abs(c.ta-c.ta0)>T)out.push([i,`${n}：資產合計 ${f0(c.ta)} 與報表原列 ${f0(c.ta0)} 不同`]);
 if(ok(c.oth)&&ok(c.rev)&&Math.abs(c.oth)>Math.abs(c.rev)*.05)out.push([i,`${n}：營業外其他淨額 ${f0(c.oth)}，超過營收 5%，請確認內容或輸入`]);
 if(ok(c.int)&&c.int>0&&c.bd===0)out.push([i,`${n}：有利息費用，但銀行借款是 0`]);if(c.bd>0&&c.int===0)out.push([i,`${n}：有銀行借款，但利息費用是 0`])});return out}
const f0=x=>x.toLocaleString("en-US",{maximumFractionDigits:1});
/* 自動標示：只寫數字事實，不寫好壞 */
function flags(ys,names,o){const s=ys.map(sum),r=ratios(ys,o),z=s.length-1,a=s[0],b=s[z],A=r[0],B=r[z],out=[],L=names[z],F=names[0],G=(x,y)=>x>0&&ok(y)?(y/x-1)*100:NaN,pc=x=>(x>=0?"+":"-")+Math.abs(x).toFixed(1)+"%";
 s.forEach((c,i)=>{if(c.eq<0)out.push(`${names[i]}權益為負 ${f0(c.eq)} 萬元。`);if(c.net<0)out.push(`${names[i]}稅後虧損 ${f0(-c.net)} 萬元。`);if(c.op<0)out.push(`${names[i]}營業虧損 ${f0(-c.op)} 萬元。`)});
 const gr=G(a.rev,b.rev),ga=G(a.ar,b.ar);if(ok(gr))out.push(`${F}至 ${L}營業收入 ${pc(gr)}${ok(ga)?`，應收帳款 ${pc(ga)}`:""}${ok(G(a.inv,b.inv))?`，存貨 ${pc(G(a.inv,b.inv))}`:""}。`);
 [["dar","應收帳款週轉天數"],["dinv","存貨週轉天數"],["ccc","現金轉換循環"]].forEach(([k,n])=>{const d=B[k].v-A[k].v;if(ok(d)&&Math.abs(d)>=5)out.push(`${n}由 ${A[k].text} 天變為 ${B[k].text} 天，${d>0?"增加":"減少"} ${Math.abs(d).toFixed(1)} 天。`)});
 if(a.bd>0&&b.bd>0)out.push(`銀行借款由 ${f0(a.bd)} 變為 ${f0(b.bd)} 萬元；短期借款占比由 ${P1(a.stb/a.bd)} 變為 ${P1(b.stb/b.bd)}。`);
 if(ok(A.icr.v)&&ok(B.icr.v))out.push(`利息保障倍數由 ${A.icr.text} 變為 ${B.icr.text}。`);if(B.cur.v<1)out.push(`${L}流動比率低於 100%，流動負債大於流動資產。`);return out}
/* 週轉需求：長期資金已支應的部分另列，不自動扣 */
const need=y=>{const c=sum(y);return{gross:c.ar+c.inv-c.ap,gap:c.ar+c.inv-c.ap-c.stb,wc:c.ca-c.cl}};
/* 固定虛構案例，改版時回歸測試用 */
const K=FIELDS.欄位.map(x=>x[0]),mk=a=>Object.fromEntries(K.map((k,i)=>[k,a[i]===undefined?NaN:a[i]]));
const DEMO=[[1800,3800,3800,600,9000,3100,2500,500,400,4700,0,7800,20500,16810,2870,220,600,480,660],[1900,4200,4200,700,9000,3700,2800,500,400,4300,0,8300,22000,17820,3080,230,870,696,680],[1800,4800,4600,800,9000,4000,3000,500,500,4000,0,9000,24000,19200,3360,240,1200,960,700]].map(mk);
const EXP={cur:["153.8%","148.6%","150.0%"],qk:["86.2%","82.4%","82.5%"],debt:["58.9%","58.5%","57.1%"],icr:["3.73","4.78","6.00"],gm:["18.0%","19.0%","20.0%"],om:["4.0%","5.0%","6.0%"],nm:["2.3%","3.2%","4.0%"],dar:["67.7","69.7","73.0"],dinv:["82.5","86.0","87.4"],dap:["54.3","57.4","57.0"],ccc:["95.9","98.4","103.4"],dsc:["不計算","2.20","2.57"]};
function selftest(){const bad=[];let n=0;const t=(m,c)=>{n++;c||bad.push(m)},E={avg:false},r=ratios(DEMO,E);Object.entries(EXP).forEach(([k,l])=>l.forEach((x,i)=>t(`${k} ${i}`,r[i][k].text===x)));
 const one=(ch,o)=>ratios([DEMO[1],{...DEMO[2],...ch}],o||E)[1];
 t("虧損保留負值",one({net:-960,pre:-900}).nm.text==="-4.0%"&&one({pre:-900}).icr.text==="-2.75");t("負權益",one({eq:-100}).debt.note==="權益為負");t("零利息",one({int:0}).icr.text==="無利息費用");
 t("零營收",["gm","om","nm","dar","ccc"].every(k=>one({rev:0})[k].text==="無法計算"));t("缺資料不當成 0",one({inv:NaN}).cur.text==="資料不足"&&one({inv:NaN}).dinv.text==="資料不足"&&one({inv:NaN}).ccc.text==="資料不足");t("無流動負債",one({stb:0,ap:0,cpl:0,ocl:0}).cur.text==="無法計算");
 const v=ratios(DEMO,{avg:true});t("平均餘額",v[0].dar.note==="期末估算"&&v[2].dar.text==="68.4"&&v[2].dar.note==="");t("應償本金",one({due:760}).dsc.text==="1.90"&&one({due:760}).dsc.note===""&&one({}).dsc.note==="簡化算法");t("無應償本息",ratios([{...DEMO[1],cpl:0},{...DEMO[2],int:0}],E)[1].dsc.text==="無應償本息");t("進貨額",one({pur:20000}).dap.text==="54.8");
 t("平衡檢查",!check(DEMO,["a","b","c"]).length&&check([{...DEMO[0],eq:7000}],["a"]).length===1);t("週轉差額",need(DEMO[2]).gap===2400&&need(DEMO[2]).wc===4000);
 t("數字讀取",num("1,200")===1200&&num("(35)")===-35&&num("−5")===-5&&num("１２")===12&&Number.isNaN(num(""))&&num("abc")===null&&num("1.2.3")===null);return{n,bad}}
g.FIN={FORM,FIELDS,NEG,RATIO,num,sum,ratios,check,flags,need,DEMO,selftest,f0};
if(typeof module!=="undefined")module.exports=g.FIN;
})(typeof window!=="undefined"?window:globalThis);
