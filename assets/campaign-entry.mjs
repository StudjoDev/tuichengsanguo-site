import {applyCampaign} from './attribution.mjs?v=7';
const hit = applyCampaign(location, document);
const note = document.getElementById('friend-note');
if (note && hit?.tag === 'intl18_friend_invite') note.hidden = false;
const korean = document.getElementById('gamebus-ko');
if (korean && hit?.tag === 'intl18_gamebus_ko') {
  korean.href = '/ko/?' + hit.search;
  korean.hidden = false;
}

// Only a recognized channel travels to the demo. Omit referrer URLs,
// campaign names, user-supplied text, scores and click IDs.
const trial = document.getElementById('trial-link');
const channel = hit?.trial ?? new Map([
  ['x','x'],['youtube','yt'],['ig','ig'],['fb','fb'],['threads','threads'],
  ['tiktok','tiktok'],['bluesky','bsky'],['reddit','reddit'],['note','note'],['press','press'],
  ['gamebus','gamebus'],['gamemint','gamemint'],['pixelpicked','pixelpicked'],['discord','discord']
]).get(hit?.params.utm_source);
if (trial && channel) {
  const url = new URL(trial.href);
  url.searchParams.set('via',channel);
  trial.href = url.href;
}
