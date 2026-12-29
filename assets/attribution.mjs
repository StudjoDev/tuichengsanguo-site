// Pass only registered campaign labels to the two stores. Never forward raw query strings.
// Exact pairs from our submission forms. Older directories already use the
// full store label. GAMES.GG received the short language code on its website URL.
const listings = new Map([
  ['gamerfocus','intl18_gamerfocus_es'], ['gamizm','intl18_gamizm_en'],
  ['plicy','intl18_plicy_ja'], ['algamexpert','intl18_algamexpert_en'],
  ['indiegamingnews','intl18_indiegamingnews_en'], ['gamesgg','en']
]);

export function registeredCampaign(query, referrer='') {
  const keys = ['utm_source','utm_campaign','utm_medium'];
  if (keys.some(key => query.getAll(key).length > 1)) return;
  // GameBus links to the home page without tags. Accept an origin-only referrer
  // or this game's exact page. Never copy a visitor's referrer or its query.
  const count = query.size ?? Array.from(query).length;
  const fromBus = count === 0 && referrer && (() => {
    try {
      const u = new URL(referrer);
      return u.origin === 'https://gamebus.app' && !u.username && !u.password &&
        ['/', '/new/studjo-sanguocats'].includes(u.pathname);
    } catch { return false; }
  })();
  const bus = 'utm_source=gamebus&utm_medium=referral&utm_campaign=ko';
  if (fromBus || (count === 3 && query.get('utm_source') === 'gamebus' &&
      query.get('utm_medium') === 'referral' && query.get('utm_campaign') === 'ko')) {
    return {tag: 'intl18_gamebus_ko', params: Object.fromEntries(new URLSearchParams(bus)), search: bus};
  }
  // Instagram adds this fixed triplet to the profile URL. Rebuild only
  // those labels on navigation, dropping click IDs and unrelated parameters.
  if (query.get('utm_source')==='ig' && query.get('utm_medium')==='social' &&
      !query.has('utm_campaign') && !query.has('via') && !query.has('entry') &&
      query.getAll('utm_content').length===1 && query.get('utm_content')==='link_in_bio') {
    return {tag:'intl18_ig_profile',
      params:{utm_source:'ig',utm_medium:'social',utm_campaign:'profile'},
      search:'utm_source=ig&utm_medium=social&utm_content=link_in_bio'};
  }
  // The trial invitation never includes a code or an account ID in the link.
  const via = query.getAll('via').length === 1 &&
    !query.has('entry') && !keys.some(key => query.has(key)) ? query.get('via') : null;
  // Keep only the arrival method when a challenge recipient visits the
  // homepage before downloading. Never propagate the score or the raw URL.
  if (['duel_link','duel_native','duel_game','duel_code','duel_goal'].includes(via)) {
    return {tag:'intl18_'+via,params:{utm_source:'duel',utm_medium:'referral'},search:'via='+via};
  }
  const invite = via === 'invite' || via === 'roster' || via === 'rostershare';
  let source = invite ? 'friend' : query.get('utm_source');
  const campaign = invite ? via : query.get('utm_campaign');
  const medium = invite ? 'referral' : query.get('utm_medium');
  if (medium === 'referral' && listings.has(source) && listings.get(source) === campaign &&
      !query.has('via') && !query.has('entry')) {
    const tag = source === 'gamesgg' ? 'intl18_gamesgg_en' : campaign;
    const params = {utm_source:source, utm_medium:medium, utm_campaign:campaign};
    return {tag, params, search:new URLSearchParams(params).toString(), trial:'press'};
  }
  // Only distinguish published press links when their exact referring
  // origin is available. Carry the resulting label across internal links.
  const directory = medium==='referral' && (
    campaign==='launch' ? ['https://gamemint.tw','gamemint'] :
    campaign==='tactics' ? ['https://pixelpicked.com','pixelpicked'] : null);
  if (source==='press' && directory && referrer) {
    try {
      if (new URL(referrer).origin===directory[0]) source=directory[1];
    } catch { /* Unknown origin keeps the generic press label. */ }
  }
  const fromDirectory = directory && source===directory[1];
  const channels = ['x','youtube','ig','fb','threads','tiktok','reddit','note','bluesky','mastodon','discord','tap','press','appmikke','appvillage','appbase','gameyard'];
  const topics = ['shu12','spears','tactics','rivals','zhouyu','lubu','guanyu','guide','launch','nlgl_shu','snappy_readability'];
  const officialDuel = ['x','reddit'].includes(source) && campaign === 'shu11' && medium === 'organic_social';
  // The earlier Korean roster post already used x/shu12. Keep this English tip distinct.
  const recruitTip = source === 'x' && medium === 'organic_social' && campaign === 'recruit_en';
  if (!invite && !officialDuel && !recruitTip && !fromDirectory && (!channels.includes(source) || !topics.includes(campaign) ||
      !['organic_social','referral'].includes(medium))) return;
  const tag = officialDuel ? 'intl18_duel_' + source : 'intl18_' + source + '_' + campaign;
  const params = {utm_source:source, utm_medium:medium, utm_campaign:campaign};
  return {tag, params, search: invite ? 'via=' + via : new URLSearchParams(params).toString()};
}

export function applyCampaign(location, document) {
  const hit = registeredCampaign(new URLSearchParams(location.search),document.referrer);
  if (!hit) return;
  const {tag,params,search} = hit;
  for (const a of document.querySelectorAll('a[href]')) {
    const u = new URL(a.href);
    if (u.hostname === 'play.google.com' && u.searchParams.get('id') === 'com.studjo.sanguocats') {
      u.searchParams.set('referrer', new URLSearchParams({...params,utm_campaign:tag,utm_content:document.documentElement.lang}).toString());
    } else if (u.hostname === 'apps.apple.com' && u.pathname.endsWith('/id6820594185')) {
      u.searchParams.set('pt','126354169');
      u.searchParams.set('ct',tag);
      u.searchParams.set('mt','8');
    } else if (u.origin === location.origin &&
               /^\/duel\/(?:en\/|ja\/|ko\/|zh-hans\/|th\/|es\/|pt-br\/)?$/.test(u.pathname) &&
               !u.search && !u.hash) {
      u.search = search;
    } else if (u.origin === location.origin && a.hasAttribute('hreflang') &&
               ['/','/zh-hans/','/en/','/ja/','/ko/','/th/','/es/','/pt-br/'].includes(u.pathname.replace(/^\/guide\//, '/'))) {
      u.search = search;
    } else continue;
    a.href = u.href;
  }
  return hit;
}
