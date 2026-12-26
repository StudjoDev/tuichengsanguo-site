import {applyCampaign} from './attribution.mjs?v=6';
const hit = applyCampaign(location, document);
const note = document.getElementById('friend-note');
if (note && hit?.tag === 'intl18_friend_invite') note.hidden = false;
const korean = document.getElementById('gamebus-ko');
if (korean && hit?.tag === 'intl18_gamebus_ko') {
  korean.href = '/ko/?' + hit.search;
  korean.hidden = false;
}
