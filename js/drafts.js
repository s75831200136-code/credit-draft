/* 兩份初稿的固定句型。只帶入已知事實；沒有的一律留白，不寫評述、不估價、不建議核貸。
   x.it(k) 帶入欄位；x.v(k) 人員輸入；兩者皆為純文字，這裡統一跳脫。 */
(function(g){
const H="【人工填寫】",e=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/\n/g,"<br>").replace(/【人工填寫】/g,"<b>【人工填寫】</b>");
const T=(h,rows)=>`<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%"><tr>${h.map(c=>`<th align="left">${e(c)}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${i||h[0]==="#"?"":" nowrap"}>${e(c===""||c==null?H:c)}</td>`).join("")}</tr>`).join("")}</table>`;
const h2=t=>`<h2>${t}</h2>`,h3=t=>`<h3>${t}</h3>`,p=t=>`<p>${e(t)}</p>`,H4=["項目","內容","方式","來源與日期"];
const head=x=>p("初稿由公開資料與輸入值帶入，須由人員核對。【人工填寫】為留白欄位。")+(x.gaps?p(`產出時尚有 ${x.gaps} 項未完成或待確認。`):"")+(x.demo?"<p><b>虛構案例，不是實際授信案件。</b></p>":"");
function credit(x){const it=x.it,v=x.v,A=(k,l)=>{const i=it(k);return [l||i.label,i.text,i.way,i.src]},I=(l,t,s)=>[l,t,t?"輸入":"人工",t?s:H],c=x.cases;
 return h2("個人徵信報告（初稿）")+head(x)
 +h3("一、借戶與申請內容")+T(H4,[I("案件代號",v("code"),"人員輸入"),["借款人",H,"人工",H],A("co","任職公司"),A("co_state"),A("co_cap"),A("co_biz"),I("借款用途",v("use"),"申請書"),I("申請金額",x.amt,"申請書"),I("期限、還款方式",x.term,"申請書")])
 +h3("二、信用查詢")+T(["項目","結果","查詢日期"],x.credit)
 +h3("三、擔保品")+T(H4,[I("坐落",x.site,x.deed),I("門牌",v("addr"),x.deed),A("kindage"),A("ping"),A("larea"),A("lshare"),I("他項權利",v("lien"),x.deed),I("買賣總價",x.price,x.contract),A("lval"),A("zone"),A("liq"),A("geo"),A("site"),["現勘、屋況、使用情形",H,"人工",H]])
 +h3("四、可比成交案例")+p(c.cond)+(c.rows.length?T(["#","門牌","型態","成交日","坪數","屋齡","樓層","單價（萬元／坪）","提醒","理由"],c.rows):p(H))+(c.sum?p(c.sum):"")+(it("unit").done?p(`本案扣除車位後為 ${it("unit").text}${x.diff}。`):"")
 +p("以上為成交資訊比較，不是估價。單價已扣除車位價款與面積。")+p("鑑估值："+(x.appr||H))
 +h3("五、土地增值稅試算")+T(["項目","內容","方式","來源"],["t_now","t_base","t_gain","t_gen","t_self"].map(k=>A(k)))+p("以上為概算，以稅捐機關核定為準。本次移轉後，前次移轉現值會重設；鑑估淨值應採移轉前或移轉後稅額，請依行內規定確認。")
 +h3("六、還款能力")+T(H4,[A("pay"),I("每月收入",x.inc,"收入證明"),I("其他負債月付金",x.debt,"聯徵或申請書"),A("dsr")])
 +h3("七、徵信意見")+p(v("op_credit")||H)+p("徵信人員：【人工填寫】　日期：【人工填寫】")+p("試算結果僅供參考，實際額度與條件依銀行授信審核為準。");}
function memo(x){const it=x.it,v=x.v,K=(k,l)=>[l||it(k).label,it(k).text,it(k).way],R=(l,t)=>[l,t,t?"取自徵信報告":"人工"],b=x.cbc,f=t=>b.na?"非購置住宅，另依增貸規定確認":t;
 const gr=x.grace===null?"寬限期待填":x.grace>0?`申請寬限期 ${x.grace} 年`:"未申請寬限期",ln=v("loans")?`所填房貸戶數：${v("loans")}`:"房貸戶數待查",hs=v("house")?`所填名下房屋：${v("house")}`:"持有房屋情形待查";
 return h2("授信簽案（初稿）")+head(x)
 +h3("一、案由")+p(`借款人${H}${x.useText}，申請房屋擔保貸款 ${x.amt||H}，提請審議。`)
 +h3("二、申請條件")+T(["項目","內容","方式"],[["授信科目",H,"人工"],R("申請金額",x.amt),R("期限、還款方式",x.term),["利率",H+(x.rate?`（試算假設 ${x.rate}%）`:""),"人工"],["保證人",H,"人工"]])
 +h3("三、擔保品與借戶摘要")+T(["項目","內容","方式"],[K("kindage","型態、屋齡"),K("ping"),R("坐落",x.site),R("買賣總價",x.price),K("ltv"),["鑑估值",x.appr,x.appr?"人員輸入":"人工"],K("apprltv"),R("可比案例單價",x.cases.sum),K(x.taxKey,"預估土地增值稅"),K("zone"),K("liq"),K("geo"),K("site"),K("co","任職公司"),K("co_state"),["信用查詢摘要",x.creditSum,x.creditSum?"取自徵信報告":"人工"]])
 +h3("四、法規檢核")+p("只列條件與所填事實，是否適用由人員確認。")+T(["項目","規定","本案所填事實","人員確認"],[
  ["高價住宅",`臺中市 ${x.lux} 萬元以上：上限 4 成，不得有寬限期`,f(x.price?`買賣總價 ${x.price}`:"買賣總價待填"),H],["第 3 戶以上","上限 4 成，不得有寬限期",f(ln+"；"+gr),H],["已有 1 戶房貸","央行未設成數上限，不得有寬限期",f(ln+"；"+gr),H],["無房貸但已有房屋","央行未設成數上限，不得有寬限期",f(hs+"；"+gr),H],
  ["銀行法第 12-1 條","自用住宅放款不得要求連帶保證人；已取得足額擔保時不得要求保證人","保證人待填",H],["無擔保債務 22 倍","金管會規範，房貸不計入，另有排除項目","無擔保債務待查",H]])
 +(b.graceBad?`<p><b>${e(`提醒：所填條件（${b.hit.join("、")}）依規定不得有寬限期，但本案填有寬限期，請確認。`)}</b></p>`:"")
 +p(`央行規定為 ${x.cbcFrom} 生效版，查核日 ${x.cbcChecked}。繼承取得的房屋、青年安心成家貸款、以修繕或周轉金名目增貸等另有規定，請見央行「問與答」。`)
 +h3("五、可貸上限試算")+T(["限制","計算基礎","金額"],x.caps)+p(x.capMin)
 +h3("六、5P 評估")+T(["項目","可帶入的事實","評述"],[["借款戶",(it("co_state").done?"任職公司稅籍"+it("co_state").text:"任職公司待查")+(x.creditSum?"；信用查詢："+x.creditSum:"；信用查詢待填"),v("op1")],["資金用途",[v("use"),x.price&&"總價 "+x.price].filter(Boolean).join("，"),v("op2")],["還款來源",(it("pay").done?"每月應繳 "+it("pay").text:"月付金待算")+(it("dsr").done?"；負債收入比 "+it("dsr").text:"；收入待填"),v("op3")],
  ["債權保障",[x.cases.sum,...["zone","liq","geo","site"].map(k=>it(k).label+"："+(it(k).done?it(k).text:it(k).st==="查無"?"查無，"+it(k).text:"待確認"))].filter(Boolean).join("；"),v("op4")],["授信展望","無公開資料可帶入",v("op5")]])
 +h3("七、擬辦")+p(H)+h3("八、附件")+p("□ 徵信報告　□ 土地及建物謄本　□ 買賣契約　□ 實價登錄案例表　□ 聯徵與票信查詢結果　□ 收入證明")+p("試算結果僅供參考，實際額度與條件依銀行授信審核為準。");}
g.DRAFT={credit,memo,esc:e};
})(window);