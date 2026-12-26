// Answer only the question in the referring post. Keep the ordinary landing
// and the download buttons usable with scripts disabled or a stale template.
import {registeredCampaign} from './attribution.mjs?v=6';

const answers = new Map([
  ['ja/intl18_x_spears', [
    '趙雲を仲間にするには？',
    '蜀 1-2をクリアして登場シーンを見たら、「武将」で趙雲を選びましょう。「登用挑戦」で趙雲に勝つと仲間になります。',
    ['zhaoyun','趙雲の登用手順'],
  ]],
  ['ko/intl18_x_guide', [
    '조운을 등용하려면?',
    '촉 1-2를 깨고 등장 장면을 본 뒤, 무장 목록에서 조운을 선택하세요. 등용 도전에서 조운을 이기면 아군이 됩니다.',
    ['zhaoyun','조운 등용 방법'],
  ]],
  ['en/intl18_x_rivals', [
    'Who will you recruit first?',
    'Zhuge Liang slows a charge. Huang Yueying summons three wooden tigers. After Shu 1-3, watch each hero’s intro and win their recruitment battle.',
    ['zhugeliang','Zhuge Liang'], ['huangyueying','Huang Yueying'],
  ]],
  ['ja/intl18_x_tactics', [
    '敵の騎兵、どう止める？',
    '蜀 2-2では騎兵と術士が同時に攻めてきます。槍兵一隊分の兵糧を残して騎兵を止め、味方の騎兵で術士を狙いましょう。',
    ['huangzhong','蜀 2-2の攻略と黄忠の登用'],
  ]],
  ['ko/intl18_x_zhouyu', [
    '주유의 불벽, 언제 쓸까?',
    '오나라로 시작하면 주유가 처음부터 함께합니다. 창병으로 적 기병을 막고 주유의 필살기를 쓰세요. 불벽 세 줄이 8초 동안 그 자리를 지킵니다.',
    ['zhouyu','오나라 시작 무장 보기'],
  ]],
]);

function showAnswer() {
  const query = new URLSearchParams(location.search);
  if (query.has('via') || query.has('entry')) return;
  const hit = registeredCampaign(query);
  if (!hit || hit.params.utm_medium !== 'organic_social') return;
  const locale = document.documentElement.lang;
  const answer = answers.get(locale + '/' + hit.tag);
  if (!answer) return;
  const hero = document.querySelector('.hero-copy');
  const title = hero?.querySelector('h1');
  const lead = hero?.querySelector('.lead');
  const path = '/guide/' + locale + '/';
  const guide = [...document.querySelectorAll('main a[hreflang]')].find(link =>
    link.origin === location.origin && link.pathname === path);
  if (!title || !lead || !guide) return;
  const links = document.createElement('div');
  links.className = 'battle-guides';
  for (const [id, name] of answer.slice(2)) {
    const url = new URL(path, location.origin);
    url.search = hit.search;
    url.hash = id;
    const link = document.createElement('a');
    link.href = url.href;
    link.textContent = name + ' →';
    links.append(link);
  }
  hero.classList.add('battle-answer');
  title.textContent = answer[0];
  lead.replaceChildren();
  for (const part of answer[1].split(/((?:Shu|蜀|촉) \d-\d)/)) {
    if (!/\d-\d/.test(part)) { lead.append(part); continue; }
    const stage = document.createElement('span');
    stage.textContent = part;
    lead.append(stage);
  }
  lead.after(links);
}
showAnswer();
