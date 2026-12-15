// Pass only registered campaign labels to the two stores. Never forward raw query strings.
(() => {
  const query = new URLSearchParams(location.search);
  const source = query.get('utm_source');
  const campaign = query.get('utm_campaign');
  const medium = query.get('utm_medium');
  const channels = ['x','youtube','ig','fb','threads','tiktok','reddit','note','bluesky','mastodon','discord','tap','press','appmikke','appvillage','appbase','gameyard'];
  const topics = ['shu12','spears','tactics','rivals','zhouyu','lubu','guanyu','guide','launch','nlgl_shu','snappy_readability'];
  if (!channels.includes(source) || !topics.includes(campaign) ||
      !['organic_social','referral'].includes(medium)) return;
  const tag = 'intl18_' + source + '_' + campaign;
  const params = {utm_source:source, utm_medium:medium, utm_campaign:campaign};
  for (const a of document.querySelectorAll('a[href]')) {
    const u = new URL(a.href);
    if (u.hostname === 'play.google.com' && u.searchParams.get('id') === 'com.studjo.sanguocats') {
      u.searchParams.set('referrer', new URLSearchParams({...params,utm_campaign:tag,utm_content:document.documentElement.lang}).toString());
    } else if (u.hostname === 'apps.apple.com' && u.pathname.endsWith('/id6820594185')) {
      u.searchParams.set('pt','126354169');
      u.searchParams.set('ct',tag);
      u.searchParams.set('mt','8');
    } else if (u.origin === location.origin && a.hasAttribute('hreflang') &&
               ['/','/zh-hans/','/en/','/ja/','/ko/','/th/','/es/','/pt-br/'].includes(u.pathname)) {
      u.search = new URLSearchParams(params).toString();
    } else continue;
    a.href = u.href;
  }
})();
