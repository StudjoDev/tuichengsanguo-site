/* Fixed training hand. Results come from tools/release/build_order_demo.gd. */
(() => {
  "use strict";
  const find = id => document.getElementById(id);
  const { cards, leads, answers } = orderDemo;
  const choices = [], picks = [];
  const name = card => card.name + card.kind;
  const fields = [find("slot1"), find("slot2"), find("slot3")];
  const mark = ["壹", "貳", "參"];
  const say = (head, body, type = "") => {
    find("outcome").textContent = head;
    find("reason").textContent = body;
    find("reply").dataset.result = type;
  };
  const draw = () => {
    const total = picks.length;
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
      say("先選第一令", "出令順序會改變結果。試著讓敵方強招降為普攻，再讓兩名吳將聯手。");
      return;
    }
    const lead = leads[first.type] + "。";
    if (total < 3) {
      say(first.kind + "令先手", lead + "再選" + (3 - total) + "張。" + (total === 2 && picks.every(i=>cards[i].id==="h039") ? "兩張騎兵令已連上，第三張換位武將吧。" : ""));
      return;
    }
    const result = answers[picks.join("")];
    const duo = result.pair > 0 ? cards[picks[result.pair - 1]].name + "、" + cards[picks[result.pair]].name : "";
    const extra = result.triple ? "三策發動「" + result.triple + "」，全軍戰氣再加 20。" : "";
    if (result.cut === 1 && result.pair === 2) {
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
  find("undo").onclick = () => {picks.pop(); draw()};
  find("again").onclick = () => {picks.length = 0; draw()};
  find("copyDemo").onclick = async () => {
    const line = picks.length === 3 ? "我的排法是「" + picks.map(i=>name(cards[i])).join("、") + "」。" : "";
    const share = "《推城三國：軍令》" + line + "你能用三張牌先挫銳、再聯手嗎？ https://tuichengsanguo.com/order/#try 本遊戲尚未上市，分級級別評定中。";
    const status = find("shareStatus");
    try { await navigator.clipboard.writeText(share); status.textContent = "已複製。"; }
    catch { status.textContent = share; }
  };
  draw();
  find("try").hidden = false;
})();
