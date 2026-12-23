/* 兩份企業初稿的固定句型。只帶入已知事實，沒有的留白；不寫評述、評等、核貸與否或建議額度。
   換成行內格式時改這裡。x 由 app.js 的 compute() 準備。 */
(function(g){
const H="【人工填寫】",ok=Number.isFinite,e=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/\n/g,"<br>").replace(/【人工填寫】/g,"<b>【人工填寫】</b>");
const T=(h,rows)=>`<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%"><tr>${h.map(c=>`<th align="left">${e(c)}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${e(c===""||c==null?H:c)}</td>`).join("")}</tr>`).join("")}</table>`;
const h2=t=>`<h2>${t}</h2>`,h3=t=>`<h3>${t}</h3>`,p=t=>`<p>${e(t)}</p>`,ul=l=>`<ul>${l.map(t=>`<li>${e(t)}</li>`).join("")}</ul>`,n0=x=>x.toLocaleString("en-US",{maximumFractionDigits:1}),n2=x=>x.toLocaleString("en-US",{maximumFractionDigits:2}),W=x=>ok(x)?n0(x)+" 萬元":"",Y=x=>ok(x)?n0(x):"資料不足";
const head=x=>p("初稿由公開資料與輸入值帶入，須由人員核對。【人工填寫】為留白欄位。金額單位為新臺幣萬元。")+(x.gaps?p(`產出時尚有 ${x.gaps} 項未完成或待確認。`):"")+(x.demo?"<p><b>虛構案例，不是實際授信案件。</b></p>":"");
const foot=x=>p(`計算版本：公式 ${x.vers.公式}、欄位 ${x.vers.欄位}、法規門檻 ${x.vers.法規}（查核日 ${x.RULES.查核日}）；產出日 ${x.today}。`)+(x.diff.length?p(`本案曾於 ${x.saved||"先前"} 存檔，下列結果與存檔時不同：${x.diff.map(d=>`${d[0]} ${d[1]} → ${d[2]}`).join("；")}`):"")+p("試算結果僅供參考，實際額度與條件依銀行授信審核為準。");
const inp=t=>t?"輸入":"人工",src=(t,s)=>t?s:H;
function credit(x){const v=x.v,I=(l,t,s)=>[l,t,inp(t),src(t,s)],A=(l,t)=>[l,t,t?"自動":"人工",t?x.taxSrc:x.coWhy||H],ap="申請書"+(v("adate")?" "+v("adate"):"（日期待填）"),c=x.co,R=FIN.RATIO,s=x.ys;
 const fin=FIN.FIELDS.欄位.filter(f=>f[2]!=="選填"),row=(n,k)=>[n,...s.map(y=>Y(y[k]))],rows=[];fin.forEach(([k,n])=>{rows.push(row(n,k));if(k==="oca")rows.push(row("流動資產","ca"));if(k==="nca")rows.push(row("資產總計","ta"));if(k==="ocl")rows.push(row("流動負債","cl"));if(k==="onl")rows.push(row("負債總計","tl"));if(k==="opex")rows.push(row("營業利益","op"))});
 const l=x.land,un=x.ltd?"出資額（元）":"持股（股）";
 return h2("企業徵信報告（初稿）")+head(x)
 +h3("一、借戶與申請內容")+T(["項目","內容","方式","來源與日期"],[I("案件代號",v("code"),"人員輸入"),A("借戶",c?`${c[0]}（${c[1]}）`:""),I("統一編號",v("ubn")+(v("ubn")==="00000000"?"（虛構）":""),ap),A("營業狀態、設立日",c?`營業中，${x.setup}`:""),A("資本額",c?W(x.cap):""),A("行業",c?c[4]:""),I("申請額度",x.amt>=0?`${v("use")||"用途待填"} ${W(x.amt)}`:"",ap),I("期限、動用方式",[v("term"),v("mode")].filter(Boolean).join("，"),ap),I("擔保條件",[v("gua"),v("coll")].filter(Boolean).join("，"),ap)])
 +h3("二、負責人與股權")+(x.dir?T(["職稱","姓名","代表法人",un,"比率","方式"],x.holders.map(h=>[h.t||"—",h.n||"—",h.r||"無",n0(h.s),ok(h.pct)?h.pct.toFixed(1)+"%":"待填股數","自動"]).concat(ok(x.rest)?[["其他股東","未列於董監事檔","—",n0(x.rest),(x.rest/x.org*100).toFixed(1)+"%","自動計算"]]:[]))+p(`來源：${x.dirSrc}。同一法人派多位代表時，持股只算一次。`):p(`董監事：${x.dirWhy||""}　${H}`))+p("實質受益人："+H)+p("負責人經歷與信譽："+(v("o_man")||H))
 +h3("三、關係企業候選名單")+p("只依名稱或姓名相同列為候選，同名不代表同一人，是否為同一關係企業或同一關係人由人員確認。")+(x.rel.length?T(["候選公司","列入原因","人員確認"],x.rel.map(r=>[r.n,r.w,r.c])):p((x.dir?"沒有候選，仍須依借戶申報資料確認：":"尚未查詢，須依借戶申報與聯徵資料確認：")+H))+x.omit.map(p).join("")
 +h3("四、信用與負面資訊")+T(["項目","結果","來源","查詢日期"],x.MANUAL.map((m,i)=>[m,v("cr"+i),x.SRC[i],v("cd"+i)]))+p("查無只表示該來源沒有資料，不等於沒有風險。")
 +h3("五、財務報表摘要")+T(["項目（萬元）",...x.names],rows)+p(`合計與營業利益由工具重算。最近年度財報性質：${v("ftype")||H}`)+(x.chk.length?p("報表核對提示：")+ul(x.chk.map(c=>c[1])):"")
 +h3("六、財務比率")+T(["比率",...x.names,"公式"],R.map(([k,n,m])=>[n,...x.r.map(r=>r[k].text+(r[k].note?`（${r[k].note}）`:"")),m]))+p(`週轉天數採${x.o.avg?"期初期末平均餘額":"期末餘額"}與 ${x.FORM.日數} 日計算。`)+(x.flags.length?p("自動標示的變動（只列數字，不代表好壞）：")+ul(x.flags):"")+p("原因與評述："+(v("o_fin")||H))
 +h3("七、資金需求檢核")+(ok(x.need.gap)?p(`應收帳款 + 存貨 − 應付帳款 = ${W(x.need.gross)}，扣除短期借款後差額為 ${W(x.need.gap)}；申請額度為 ${W(x.amt)||H}。`)+p(`此算法沒有扣除長期資金已支應的營運資金 ${W(x.need.wc)}（流動資產 − 流動負債）。`):p("財報資料不足，未計算。"))+p("資金用途合理性："+(v("o_need")||H))
 +h3("八、擔保品")+T(["項目","內容","方式"],[["坐落",x.site,inp(x.site)],["門牌",v("addr"),inp(v("addr"))],["建物",v("bldg"),inp(v("bldg"))],["宗地面積",ok(l.area)?`${n2(l.area)} ㎡${ok(x.share)?`，持分 ${n2(x.share)} ㎡`:""}`:"",ok(l.area)?"自動":"人工"],["公告土地現值",ok(l.val)?`${n2(l.val)} 元／㎡，${l.src}`:"",ok(l.val)?"自動":"人工"],["預估土地增值稅",ok(x.tax)?n0(x.tax)+" 元，一般用地概算":"",ok(x.tax)?"自動計算":"人工"],...x.place.geo.map(g=>[g[0],g[1],g[2]]),["可比成交案例","","人工"],["他項權利",v("lien"),inp(v("lien"))],["現勘、使用情形","","人工"],["鑑估值",v("appr")?W(x.num("appr")):"",inp(v("appr"))]])
 +h3("九、產業與營運概況")+p("主要產品、客戶、供應商與集中度："+(v("o_biz")||H))+p("產業概況與同業比較："+(v("o_ind")||H))
 +h3("十、徵信意見")+p(v("o_all")||H)+p("徵信人員：【人工填寫】　日期：【人工填寫】")+foot(x)}
function memo(x){const v=x.v,Q=(l,t)=>[l,t,t?"取自徵信報告":"人工"],r=x.r[2],R=k=>[FIN.RATIO.find(z=>z[0]===k)[1],...x.r.map(q=>q[k].text)],s=x.ys,gr=s[0].rev>0&&ok(s[2].rev)?(s[2].rev/s[0].rev-1)*100:NaN,cr=x.MANUAL.map((m,i)=>v("cr"+i)&&`${m}：${v("cr"+i)}`).filter(Boolean).join("；");
 return h2("企業授信簽案（初稿）")+head(x)
 +h3("一、案由")+p(`借戶${x.name||H}因${v("use")||H}需要，申請授信額度 ${W(x.amt)||H}，提請審議。`)
 +h3("二、申請條件")+T(["項目","內容","方式"],[["授信科目","","人工"],Q("額度",W(x.amt)),Q("期限、動用方式",[v("term"),v("mode")].filter(Boolean).join("，")),["利率、手續費","","人工"],Q("擔保條件",[v("gua"),v("coll")].filter(Boolean).join("，")),["保證人","","人工"],["還款來源","","人工"]])
 +h3("三、授信往來與總授信金額")+T(["項目","金額","說明"],[["既有授信",W(x.exist),x.existSrc],["扣除項目與重複額度",W((x.num("ded")||0)+(x.num("dup")||0)),"人員輸入"],["本案申請",W(x.amt),"申請書"],["總授信金額",W(x.total),"自動計算"]])
 +h3("四、財務摘要")+T(["項目（萬元）",...x.names],[["營業收入",...s.map(y=>Y(y.rev))],["稅後淨利",...s.map(y=>Y(y.net))],["權益總計",...s.map(y=>Y(y.eq))],...["cur","debt","icr","ccc","dsc"].map(R)])
 +h3("五、法規檢核")+p("只列條件與已知事實，是否適用由人員確認。")+T(["項目","規定","本案已知事實","人員確認"],x.law.map(l=>[l[0],`${l[1]}（${l[3]}）`,l[2],""]))
 +h3("六、額度參考試算")+p("三項並列供人員參考，工具不取最低值，也不建議額度。")+T(["項目","計算基礎","結果"],[["營運週轉差額","應收帳款 + 存貨 − 應付帳款 − 短期借款",ok(x.need.gap)?`${W(x.need.gap)}，未扣長期資金 ${W(x.need.wc)}`:"財報資料不足"],["擔保值","（鑑估值 − 預估土地增值稅 − 前順位抵押）× 行內成數",ok(x.colv)?W(x.colv):x.colWhy],["同一法人限額","銀行淨值 × 法定比率 − 本行既有授信 − 本案；行內限額另查",x.lim||"待輸入銀行淨值與本行餘額"]])
 +h3("七、5P 評估")+T(["項目","可帶入的事實","評述"],[["借款戶",[x.co?`營業中，${x.setup}設立`:"公司登記待查",cr||"信用查詢待填"].join("；"),v("o1")],["資金用途",`${v("use")||"用途待填"}，申請 ${W(x.amt)||"待填"}${ok(x.need.gap)?`；週轉差額 ${W(x.need.gap)}`:""}`,v("o2")],["還款來源",`利息保障倍數 ${r.icr.text}；償債保障比率 ${r.dsc.text}${r.dsc.note?`（${r.dsc.note}）`:""}`,v("o3")],["債權保障",[v("gua"),v("coll"),v("appr")?`鑑估值 ${W(x.num("appr"))}`:"鑑估值待填","保證人待填"].filter(Boolean).join("；"),v("o4")],["授信展望",ok(gr)?`${x.names[0]}至 ${x.names[2]}營收 ${gr>=0?"+":"-"}${Math.abs(gr).toFixed(1)}%`:"營收資料不足",v("o5")]])
 +h3("八、擬辦")+p(H)+h3("九、附件")+p("□ 企業徵信報告　□ 公司登記與章程　□ 董監事及股東名冊　□ 三年財務報表與會計師查核報告　□ 營業稅申報書　□ 同一關係企業及集團企業資料表　□ 聯徵與票信查詢結果　□ 土地及建物謄本、鑑估資料")+foot(x)}
g.CDRAFT={credit,memo};
})(window);
