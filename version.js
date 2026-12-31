'use strict';
// The version of the game, and what changed. Raise it with every change to the game: the site refuses a changed page with an old number.
// Third number: small updates. Second number: big additions. 1.0.0 is the first campaign version.
const Version = (() => {
  // Newest first. The top one is the version you are running.
  const NEWS = [
    { v: '1.6.0', what: ['You can sign in with Google, and your campaign, your fight in progress and your saved battles follow you to any device. What you already have comes along.',
      'You choose the name other players will see. Playing without an account works as before.'] },
    { v: '1.5.0', what: ['The game now fits phones, upright or sideways. The map is bigger, every maneuver is on screen without scrolling sideways, and Commit stays at the bottom where your thumb is.',
      'Pinch the map to zoom and drag it to look around. On phones and tablets, the buttons at the top of a fight are now under More.'] },
    { v: '1.4.0', what: ['Choose how hard it is: Cadet, Veteran or Ace, in the campaign and in single missions. It changes who you meet and how likely you are to live through a crash. Your plane and the dice work the same on every level.',
      'In a campaign you can change it between missions. Campaigns already under way carry on as Veteran, which is how the game has played so far.'] },
    { v: '1.3.1', what: ['The card with a maneuver\'s details no longer covers your plane or the places you could fly to. It finds a free spot and stays there while you compare maneuvers.'] },
    { v: '1.3.0', what: ['Wingmen work together. Get behind a friend and you see which way they go next, and they see the same of you. Two friends in one hex facing the same way fly in formation, and the wingman usually follows the leader.',
      'Computer pilots now stay closer to their wingmen, on both sides.', 'They no longer know exactly what their friends are about to do. They see only what you would see.'] },
    { v: '1.2.0', what: ['The game has a name of its own: Iron & Laurel, Dogfights of the Great War. The start page has new words too. Your fights, campaign, saved battles and links all carry on.'] },
    { v: '1.1.0', what: ['Campaign medals: each country gives its own, from the Iron Cross and the Military Cross up to the Blue Max. Your pilot card shows yours and what the next one takes.',
      'Do well and other squadrons may ask you to join them. The ones with famous pilots only ask for a good score. Your choice, every time.',
      'More news: the big events of the war on their real dates, who leads both sides, and how your squadron did each month.', 'Escadrilles 3 and 103 were both part of the Storks. The squadron page now explains that and tells them apart.'] },
    { v: '1.0.1', what: ['Computer pilots far from the enemy now fly to the fight instead of wandering or circling on the way.'] },
    { v: '1.0.0', what: ['The campaign is here. Choose a country and a squadron, and fly one pilot through dated missions to the Armistice.',
      'Headquarters shows your next mission, the news, a leaderboard and the pilots on both sides. The war goes on around you, and chance decides how the real aces fare.',
      'Being shot down can mean a hospital bed, a prison camp or the end. You can fly as a squadron mate while your own pilot is out.', 'Your campaign mission and any other fight are kept side by side.'] },
    { v: '0.9.1', what: ['An Objective button during a fight shows the story, how to win and how the fight stands.'] },
    { v: '0.9.0', what: ['The game now has version numbers. You see this one on every screen and in problem reports, and the game tells you when a newer one is out.',
      '33 real aces to meet, pick by name or fly as, with their own flying styles and paint. One of them is only ever an enemy.',
      'Save up to five finished battles, watch them again and share them.', 'Choose where you start, in your own area or anywhere on the map.', 'A start page and a guided first duel.', 'Smoke and fire are easier to tell from the woods below.'] },
  ];
  const nums = (v) => /^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null;
  // Whether version a is newer than b. False when either isn't a version number.
  function newer(a, b) { const x = nums(a), y = nums(b); if (!x || !y) return false; const k = [0, 1, 2].find(i => x[i] !== y[i]); return k !== undefined && x[k] > y[k]; }
  return { NOW: NEWS[0].v, NEWS, newer };
})();
if (typeof module !== 'undefined') module.exports = Version;
