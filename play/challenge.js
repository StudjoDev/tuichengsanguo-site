/* Optional, player-initiated challenge. No server state, leaderboard or prize. */
const GateChallenge = (() => {
  'use strict';
  const locales = new Map([
    ['zh-Hant', ['挑戰 {n} 秒', '快了 {n} 秒！', '平手！', '慢了 {n} 秒', '挑戰好友', '連結已複製', '我用 {n} 秒攻破虎牢關。你能更快嗎？', '複製連結']],
    ['zh-Hans', ['挑战 {n} 秒', '快了 {n} 秒！', '平手！', '慢了 {n} 秒', '挑战好友', '链接已复制', '我用 {n} 秒攻破虎牢关。你能更快吗？', '复制链接']],
    ['en', ['Beat {n}s', '{n}s faster!', 'A tie!', '{n}s slower', 'Challenge a friend', 'Link copied', 'I took Hulao Pass in {n}s. Can you beat my time?', 'Copy link']],
    ['ja', ['目標は{n}秒切り', '{n}秒速い！', '同タイム！', '{n}秒遅れ', '友達に挑戦', 'リンクをコピーしました', '虎牢関を{n}秒で突破！ この記録を超えられる？', 'リンクをコピー']],
    ['ko', ['{n}초 기록에 도전', '{n}초 더 빨라요!', '동점!', '{n}초 더 걸렸어요', '친구에게 도전', '링크 복사 완료', '호로관을 {n}초 만에 돌파했어요. 더 빨리 깰 수 있나요?', '링크 복사']],
    ['es', ['En menos de {n} s', '¡{n} s menos!', '¡Empate!', '{n} s más', 'Lanzar un reto', 'Enlace copiado', 'Tomé el paso Hulao en {n} s. ¿Puedes hacerlo más rápido?', 'Copiar enlace']],
    ['pt-BR', ['Bata a marca de {n} s', '{n} s a menos!', 'Empate!', '{n} s a mais', 'Desafiar alguém', 'Link copiado', 'Conquistei o Passo de Hulao em {n} s. Consegue bater meu tempo?', 'Copiar link']],
    ['vi', ['Phá mốc {n} giây', 'Nhanh hơn {n} giây!', 'Hòa!', 'Chậm hơn {n} giây', 'Thách bạn bè', 'Đã sao chép', 'Mình đã vượt Hổ Lao Quan trong {n} giây. Bạn có nhanh hơn không?', 'Chép liên kết']],
    ['ms', ['Bawah {n} saat', '{n} saat lebih cepat!', 'Seri!', '{n} saat lebih lambat', 'Cabar kawan', 'Pautan disalin', 'Saya menawan Kubu Hulao dalam {n} saat. Boleh kalahkan masa saya?', 'Salin pautan']],
    ['id', ['Di bawah {n} detik', '{n} detik lebih cepat!', 'Seri!', '{n} detik lebih lambat', 'Tantang teman', 'Tautan disalin', 'Aku menjebol Gerbang Hulao dalam {n} detik. Bisa lebih cepat?', 'Salin tautan']],
    ['th', ['ทำเวลาให้ไวกว่า {n} วิ', 'เร็วกว่า {n} วิ!', 'เสมอกัน!', 'ช้ากว่า {n} วิ', 'ท้าเพื่อน', 'คัดลอกลิงก์แล้ว', 'ฉันตีด่านเฮาโลก๋วนแตกใน {n} วินาที คุณทำได้เร็วกว่านี้ไหม?', 'คัดลอกลิงก์']],
  ]);
  const format=(label,n)=>label.replace('{n}',String(n));
  // A shared time is an informal target. Only the fragment carries the score.
  const valid=n=>Number.isInteger(n)&&n>=10&&n<=60;
  function read(hash) {
    const m=/^#beat=([1-6][0-9])$/.exec(hash);
    return m&&valid(Number(m[1]))?Number(m[1]):null;
  }
  function challenge(lang, seconds, target=null) {
    const [beat,faster,tie,slower,invite,copied,words,copy]=locales.get(lang)||locales.get('en');
    const delta=valid(seconds)&&valid(target)?seconds-target:null;
    return {
      label:valid(target)?format(beat,target):'',
      comparison:delta===null?'':delta===0?tie:format(delta<0?faster:slower,Math.abs(delta)),
      text:valid(seconds)?format(words,seconds):'',invite,copied,copy
    };
  }
  function link(lang, seconds) {
    if(!locales.has(lang)||!valid(seconds))return '';
    return 'https://tuichengsanguo.com/play/'+lang.toLowerCase()+'.html?via=friend#beat='+seconds;
  }
  function available(source,origin) {
    return source==='site'&&origin==='https://tuichengsanguo.com';
  }
  // Cancelling the platform picker must not silently replace the clipboard.
  async function handoff(nav,data) {
    if(typeof nav.share==='function'){
      try{await nav.share(data);return 'sent';}
      catch(error){if(error?.name==='AbortError')return 'cancel';}
    }
    try{await nav.clipboard.writeText(data.url);return 'copied';}
    catch{return 'select';}
  }
  return {challenge,read,link,available,handoff};
})();
if(typeof module!=='undefined')module.exports=GateChallenge;
