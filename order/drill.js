/* Fixed training hand. Results come from tools/release/build_order_demo.gd. */
(() => {
  "use strict";
  const find = id => document.getElementById(id);
  const { cards, leads, answers } = orderDemo;
  const choices = [], picks = [];
  const name = card => card.name + card.kind;
  const fields = [find("slot1"), find("slot2"), find("slot3")];
  const mark = ["壹", "貳", "參"];
  const tasks = [
    {key:"cut", short:"壹　挫銳", title:"先破亂刀，再放火",
      goal:"先讓敵方強招降為普攻，再讓兩位吳將聯手。",
      clue:find("clue").textContent, more:find("clueMore").textContent,
      win:r=>r.cut===1 && r.pair===2},
    {key:"ce", short:"貳　三連", title:"同一輪，回氣又放火",
      goal:"讓全軍額外獲得 20 戰氣，還要讓兩位吳將聯手。",
      clue:"三張同色的令可以發動三連。紫色的策令會幫全軍回氣。",
      more:"三張策令分別屬於不同的吳將。排在最前面的兩位會聯手，一輪只觸發一次。",
      win:r=>Boolean(r.triple && r.pair>0)},
    {key:"solo", short:"參　獨斷", title:"打斷亂刀，讓一人追擊",
      goal:"不讓兩位武將聯手。先削去一格蓄力，再讓同一位武將追擊。",
      clue:"這回先看人名。哪位武將手上有三張令，而且兵種能剋制黃巾刀兵？",
      more:"孫策是騎兵。把出手機會都交給她，就能同時挫銳與獨斷。",
      win:r=>r.solo && r.cut===1}
  ];
  const buttons = [],cleared = new Set();
  const route = t => (t.key === "cut" ? "" : "?drill="+t.key) + "#try";
  const requested = () => tasks.find(t=>t.key===new URLSearchParams(location.search).get("drill")) || tasks[0];
  let task=requested();
  const refreshButtons=()=>{
    buttons.forEach((b,i)=>{
      b.setAttribute("aria-pressed", String(tasks[i]===task));
      b.textContent=tasks[i].short+(cleared.has(tasks[i])?" ✓":"");
    });
  };
  const say = (head, body, type = "") => {
    find("outcome").textContent = head;
    find("reason").textContent = body;
    find("reply").dataset.result = type;
  };
  const draw = () => {
    const total = picks.length;
    find("advance").hidden=true;
    choices.forEach((b,i) => {
      const rank = picks.indexOf(i);
      b.setAttribute("aria-pressed", String(rank !== -1));
      b.setAttribute("aria-label", name(cards[i]) + "令，" + cards[i].cls +
        (rank < 0 ? "" : "，第" + (rank + 1) + "令，按一下移除"));
      b.querySelector("em").textContent = rank < 0 ? cards[i].cls : "第" + (rank + 1) + "令";
      b.setAttribute("aria-disabled", String(rank < 0 && total === 3));
    });
    fields.forEach((el,i) => {
      el.textContent = i < total ? name(cards[picks[i]]) : mark[i];
      el.dataset.active = i < total ? "yes" : "no";
    });
    find("undo").disabled = !total;
    find("again").disabled = !total;
    find("shareTitle").textContent = total === 3 ? "複製我的排法" : "複製挑戰連結";
    find("shareStatus").textContent = "";
    const first = cards[picks[0]];
    if (!total) {
      say("先選第一令", task.goal);
      return;
    }
    const lead = leads[first.type] + "。";
    if (total < 3) {
      const twoRiders=total===2 && picks.every(i=>cards[i].id==="h039");
      const suggestion=twoRiders && task.key==="cut" ? "兩張騎兵令已連上，第三張換位武將吧。" :
        twoRiders && task.key==="solo" ? "已能打斷亂刀，還有一張孫策的令。" : "";
      say(first.kind + "令先手", lead + "再選" + (3 - total) + "張。" + suggestion);
      return;
    }
    const result = answers[picks.join("")];
    const duo = result.pair > 0 ? cards[picks[result.pair - 1]].name + "、" + cards[picks[result.pair]].name : "";
    const extra = result.triple ? "三策發動「" + result.triple + "」，全軍戰氣再加 20。" : "";
    const won=task.win(result);
    if(won){
      cleared.add(task);
      refreshButtons();
      const next=tasks.find(t=>!cleared.has(t));
      if(next){
        find("advance").textContent="接著試「"+next.title+"」 →";
        find("advance").hidden=false;
      }
    }
    if(task.key==="ce"){
      if(won) say("三策得氣，聯手放火", extra+duo+"聯手，但亂刀仍會發動。這一手想回氣就得放棄挫銳。","win");
      else say(result.solo ? "孫策獨斷，還差三策" : "有火計，還差三策",
        "只排到 "+picks.filter(i=>cards[i].type==="ce").length+" 張策令。試試把三個位置都換成紫色的策令。","near");
      return;
    }
    if(task.key==="solo"){
      if(won) say("成功！挫銳加獨斷","孫策一人連出三令，先讓亂刀降為普攻，還能再追擊一次。"+lead,"win");
      else say(result.cut > 0 ? "擋下亂刀，卻是聯手" : "火計成功，還沒擋下亂刀",
        duo+"已經聯手。試試讓同一位騎兵連出三張令。","near");
      return;
    }
    if (won) {
      say("成功！先挫銳，再火計", "孫策連出兩令，亂刀降為普攻。" + duo + "接著聯手，敵人灼燒兩回合。" + lead, "win");
    } else if (result.solo) {
      say("擋下亂刀，孫策獨斷", "三令同將會再追擊一次。保留前兩張，第三張換成周瑜或太史慈就能聯手。" + lead, "near");
    } else if (result.cut === 2) {
      say("兩招都有，順序相反", duo + "先聯手，孫策在第三令才挫銳。試著把第一張移到最後。" + lead, "near");
    } else {
      say("火計成功，亂刀仍會發動", duo + "聯手能讓敵人灼燒，卻沒有連續兩張騎兵令削去蓄力。" + extra + lead, "near");
    }
  };
  cards.forEach((card,i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "token " + card.type;
    const img = document.createElement("img");
    img.src = card.id + ".png"; img.alt = ""; img.draggable = false;
    img.className = card.id;
    const portrait = document.createElement("span"); portrait.append(img);
    const big = document.createElement("strong"); big.textContent = card.kind;
    const label = document.createElement("b"); label.textContent = card.name;
    b.append(portrait,big,label,document.createElement("em"));
    b.addEventListener("click", () => {
      const j = picks.indexOf(i);
      if (j >= 0) picks.splice(j,1);
      else if (picks.length < 3) picks.push(i);
      else return;
      draw();
    });
    choices.push(b);
    find("hand").append(b);
  });
  const select = (next, changeUrl=true) => {
    task = next;
    picks.length=0;
    find("challenge").textContent=task.title;
    find("clue").textContent=task.clue;
    find("clueMore").textContent=task.more;
    find("hints").open=false;
    if(changeUrl){
      const url=location.pathname+route(task);
      if(url!==location.pathname+location.search+location.hash)history.pushState(null,"",url);
    }
    refreshButtons();
    draw();
  };
  tasks.forEach(t=>{
    const b=document.createElement("button");
    b.type="button";
    b.onclick=()=>{if(t!==task)select(t)};
    buttons.push(b);find("missions").append(b);
  });
  find("advance").onclick=()=>{
    const next=tasks.find(t=>!cleared.has(t));
    if(!next)return;
    select(next);
    buttons[tasks.indexOf(task)].focus({preventScroll:true});
    find("try").scrollIntoView({block:"start"});
  };
  window.addEventListener("popstate",()=>{const next=requested();if(next!==task)select(next,false)});
  find("undo").onclick = () => {picks.pop(); draw()};
  find("again").onclick = () => {picks.length = 0; draw()};
  find("copyDemo").onclick = async () => {
    const line = picks.length === 3 ? "我的排法是「" + picks.map(i=>name(cards[i])).join("、") + "」。" : "";
    const share = "《推城三國：軍令》"+task.title+"。"+line+"換你出令！ https://tuichengsanguo.com/order/"+route(task)+" 本遊戲尚未上市，分級級別評定中。";
    const status = find("shareStatus");
    try { await navigator.clipboard.writeText(share); status.textContent = "已複製。"; }
    catch { status.textContent = share; }
  };
  select(task,false);
  find("try").hidden = false;
})();
