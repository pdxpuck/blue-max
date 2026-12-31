'use strict';
// Real aces: who they were, what they flew and when, how they fought, and how their planes were painted.
// Facts were checked against the sources listed in NOTES.md. All wording is ours.
//
// planes: each type they flew, with the months they flew it (from, to). '1917-01' can also mean earlier: our planes start there.
//   A type covers its close relatives: N17 the Nieuport 16 to 24, SE5 the S.E.5, AL5 the D.V, DR1 the F.I prototypes.
//   paint: w wings, f fuselage, t tail, c nose, b bands in front of the tail, s stripes on the top wing, face: eyes on the nose.
//   look: the paint in words. unsure: what sources don't agree on or we couldn't confirm.
// foeOnly: JT wants this pilot met only as an enemy. The player never flies as them and never has them as a wingman. The campaign must keep to this.
// style is how the computer flies them. units and died are there for the campaign, which leaves everyone's fate to chance.
const Aces = (() => {
  const RED = '#c22d1c', BLACK = '#22211f', WHITE = '#f1ede0', BLUE = '#26468c', NAVY = '#2b3d63', LILAC = '#b79bc9', FRANCE = [BLUE, WHITE, RED];
  const on = (from, to, paint, look, unsure) => ({ from, to, paint: paint || null, look: look || '', unsure: unsure || '' });
  const LIST = [
    // Britain, Canada and Australia
    { id: 'ball', name: 'Capt. Albert Ball', service: 'british', country: 'Britain', kills: 44, style: 'aggressive', units: [['56 Squadron', '1917-04', '1917-05']], died: '1917-05-07',
      bio: 'Hunted alone, slipped in close from below and never minded the odds.',
      planes: { N17: on('1917-04', '1917-05', { c: RED }, 'red nose'), SE5: on('1917-04', '1917-05') } },
    { id: 'bishop', name: 'Maj. Billy Bishop', service: 'british', country: 'Canada', kills: 72, style: 'aggressive', units: [['60 Squadron', '1917-03', '1917-08'], ['85 Squadron', '1918-05', '1918-06']],
      bio: 'Liked to go out alone and strike by surprise. Historians still argue over his score.',
      planes: { N17: on('1917-03', '1917-07', { c: BLUE }, 'blue nose'), SE5: on('1917-07', '1918-06') } },
    { id: 'mccudden', name: 'Maj. James McCudden', service: 'british', country: 'Britain', kills: 57, style: 'cautious', units: [['56 Squadron', '1917-08', '1918-03']], died: '1918-07-09',
      bio: 'Stalked his targets patiently and broke off any fight he had not started on his own terms.',
      planes: { SE5: on('1917-08', '1918-03', { c: RED }, 'red spinner taken from a German two-seater he shot down') } },
    { id: 'mannock', name: 'Maj. Mick Mannock', service: 'british', country: 'Britain', kills: 61, style: 'balanced', units: [['40 Squadron', '1917-05', '1918-01'], ['74 Squadron', '1918-03', '1918-06'], ['85 Squadron', '1918-07', '1918-07']], died: '1918-07-26',
      bio: 'A careful leader who taught his pilots to attack from above and never from below.',
      planes: { N17: on('1917-05', '1917-09'), SE5: on('1918-03', '1918-07') } },
    { id: 'collishaw', name: 'Maj. Raymond Collishaw', service: 'british', country: 'Canada', kills: 60, style: 'aggressive', units: [['10 Naval Squadron', '1917-04', '1917-08'], ['13 Naval Squadron', '1917-11', '1917-12'], ['203 Squadron', '1918-01', '1918-10']],
      bio: 'Led the Black Flight, five naval triplanes with black noses and names to match.',
      planes: { TRI: on('1917-04', '1917-08', { c: BLACK }, 'black nose, and the name Black Maria on the side'), CAM: on('1917-11', '1918-10') } },
    { id: 'little', name: 'Capt. Robert Little', service: 'british', country: 'Australia', kills: 47, style: 'aggressive', units: [['8 Naval Squadron', '1917-01', '1917-07'], ['203 Squadron', '1918-03', '1918-05']], died: '1918-05-27',
      bio: 'Held his fire until he was about 25 yards away, often with nobody beside him.',
      planes: { TRI: on('1917-04', '1917-07'), CAM: on('1917-07', '1918-05') } },
    { id: 'barker', name: 'Maj. William Barker', service: 'british', country: 'Canada', kills: 50, style: 'aggressive', units: [['28 Squadron', '1917-09', '1918-04'], ['66 Squadron', '1918-04', '1918-07'], ['139 Squadron', '1918-07', '1918-09'], ['201 Squadron', '1918-10', '1918-10']],
      bio: 'Fought a whole formation of Fokkers alone in October 1918, was hit three times and lived.',
      planes: { CAM: on('1917-09', '1918-09', { b: [WHITE, BLACK, WHITE, BLACK, WHITE] }, 'black and white bands in front of the tail'), SNI: on('1918-10', '1918-10', { b: [WHITE, null, WHITE, null, WHITE, null, WHITE, null, WHITE] }, 'five narrow white bands in front of the tail') } },
    { id: 'maclaren', name: 'Maj. Donald MacLaren', service: 'british', country: 'Canada', kills: 54, style: 'balanced', units: [['46 Squadron', '1917-11', '1918-10']],
      bio: 'Scored every one of his victories in a Camel, all in the last nine months of the war.', planes: { CAM: on('1918-02', '1918-10') } },
    { id: 'mckeever', name: 'Capt. Andrew McKeever', service: 'british', country: 'Canada', kills: 31, style: 'aggressive', units: [['11 Squadron', '1917-05', '1918-01']],
      bio: 'Flew the big Bristol like a single-seater, most often with Leslie Powell on the rear gun.', planes: { F2B: on('1917-06', '1917-11') } },
    { id: 'king', name: 'Capt. Roy King', service: 'british', country: 'Australia', kills: 26, style: 'aggressive', units: [['4 Squadron, Australian Flying Corps', '1918-03', '1918-11']],
      bio: 'Won seven victories in a Snipe in eight days, more than anyone else in that plane.', planes: { CAM: on('1918-05', '1918-10'), SNI: on('1918-10', '1918-11') } },
    // France
    { id: 'guynemer', name: 'Capt. Georges Guynemer', service: 'french', country: 'France', kills: 54, style: 'aggressive', units: [['Escadrille 3, the Storks', '1917-01', '1917-09']], died: '1917-09-11',
      bio: 'The hero of France, frail on the ground and fearless in the air. He called all his planes Old Charles.',
      planes: { SP7: on('1917-01', '1917-09', { b: FRANCE }, 'red, white and blue band near the tail, and a stork on the side'), S13: on('1917-09', '1917-09', { b: FRANCE }, 'red, white and blue band near the tail, and a stork on the side', 'We found the band described for his SPAD VII, not this plane.') } },
    { id: 'fonck', name: 'Lt. René Fonck', service: 'french', country: 'France', kills: 75, style: 'cautious', units: [['Escadrille 103, the Storks', '1917-04', '1918-11']],
      bio: 'The top Allied ace. He stayed out of dogfights, waited for the right moment and needed very few bullets.', planes: { SP7: on('1917-04', '1917-12'), S13: on('1917-12', '1918-11') } },
    { id: 'nungesser', name: 'Lt. Charles Nungesser', service: 'french', country: 'France', kills: 43, style: 'aggressive', units: [['Escadrille 65', '1917-01', '1918-11']],
      bio: 'Kept flying through a long list of broken bones, and liked a good time on the ground as well.',
      planes: { N17: on('1917-01', '1917-12', { s: FRANCE }, 'silver, with red, white and blue wing stripes and a black heart holding a skull, a coffin and candles'), S13: on('1918-08', '1918-08') } },
    // United States
    { id: 'lufbery', name: 'Maj. Raoul Lufbery', service: 'american', country: 'United States', kills: 17, style: 'balanced', units: [['Lafayette Escadrille', '1917-01', '1918-01'], ['94th Aero Squadron', '1918-03', '1918-05']], died: '1918-05-19',
      bio: 'The star of the Lafayette Escadrille, who then taught the first American squadrons how to stay alive.', planes: { N17: on('1917-01', '1917-06'), N28: on('1918-04', '1918-05') } },
    { id: 'rickenbacker', name: 'Capt. Eddie Rickenbacker', service: 'american', country: 'United States', kills: 26, style: 'balanced', units: [['94th Aero Squadron', '1918-03', '1918-11']],
      bio: 'A famous racing driver before the war. He became the top American ace by never taking on bad odds.',
      planes: { N28: on('1918-04', '1918-05', null, 'the 94th\'s hat in a ring on the side'), S13: on('1918-07', '1918-11', null, 'a white 1, and the 94th\'s hat in a ring on the side') } },
    { id: 'luke', name: 'Lt. Frank Luke', service: 'american', country: 'United States', kills: 18, style: 'aggressive', units: [['27th Aero Squadron', '1918-07', '1918-09']], died: '1918-09-29',
      bio: 'The Arizona Balloon Buster. All his victories came in under three weeks.', planes: { S13: on('1918-09', '1918-09') } },
    { id: 'campbell', name: 'Lt. Douglas Campbell', service: 'american', country: 'United States', kills: 6, style: 'balanced', units: [['94th Aero Squadron', '1918-03', '1918-06']],
      bio: 'Won one of his squadron\'s first two victories right above its own airfield.', planes: { N28: on('1918-04', '1918-06', null, 'the 94th\'s hat in a ring on the side') } },
    // Germany
    { id: 'richthofen', name: 'Rittm. Manfred von Richthofen', service: 'german', country: 'Germany', kills: 80, style: 'balanced', units: [['Jasta 11', '1917-01', '1917-06'], ['Jagdgeschwader I', '1917-06', '1918-04']], died: '1918-04-21',
      bio: 'The Red Baron, the top ace of the war. A cool hunter who picked his fights and shot well.',
      planes: { AL3: on('1917-01', '1917-06', { w: RED, f: RED, t: RED, c: RED }, 'red all over'), AL5: on('1917-06', '1917-08', { f: RED, t: RED, c: RED }, 'mostly red', 'His several D.Vs were not all painted alike.'), DR1: on('1917-08', '1918-04', { w: RED, f: RED, t: RED, c: RED }, 'red all over', 'Only his last triplanes were red all over.') } },
    { id: 'lothar', name: 'Oblt. Lothar von Richthofen', short: 'L. Richthofen', service: 'german', country: 'Germany', kills: 40, style: 'aggressive', units: [['Jasta 11', '1917-03', '1918-08']],
      bio: 'The Red Baron\'s younger brother. He went straight at the enemy and was wounded again and again.',
      planes: { AL3: on('1917-03', '1917-05', { b: [RED] }, 'red band around the fuselage'), DR1: on('1918-02', '1918-03', { w: '#dcb437', c: RED }, 'red nose and yellow top wing', 'Some sources put the yellow on the tail instead of the wing.'), DV7: on('1918-07', '1918-08') } },
    { id: 'voss', name: 'Ltn. Werner Voss', service: 'german', country: 'Germany', kills: 48, style: 'aggressive', units: [['Jasta 2 Boelcke', '1917-01', '1917-05'], ['Jasta 10', '1917-07', '1917-09']], died: '1917-09-23',
      bio: 'Twenty years old and a born flier. In his last fight he held off a group of British aces alone.',
      planes: { AL3: on('1917-01', '1917-07'), DR1: on('1917-08', '1917-09', { w: '#7f938c', f: '#8fa8ad', t: WHITE, c: '#5c6b4f', face: true }, 'silvery blue and green, with a face painted on the nose', 'Sources differ on the color of the nose.') } },
    { id: 'udet', name: 'Oblt. Ernst Udet', service: 'german', country: 'Germany', kills: 62, style: 'balanced', units: [['Jasta 37', '1917-08', '1918-03'], ['Jasta 11', '1918-03', '1918-04'], ['Jasta 4', '1918-05', '1918-11']],
      bio: 'Second only to the Red Baron in Germany, and a joker. His Fokker\'s tail told pursuers "Not you!"',
      planes: { AL5: on('1917-08', '1918-03', { f: BLACK }, 'black, with LO on the side for his girlfriend'), DV7: on('1918-05', '1918-09', { f: RED, s: [RED, WHITE, RED, WHITE, RED, WHITE, RED, WHITE] }, 'red, with red and white stripes on the top wing', 'Sources differ on the color of the nose.'), SS3: on('1918-10', '1918-10') } },
    { id: 'jacobs', name: 'Ltn. Josef Jacobs', service: 'german', country: 'Germany', kills: 48, style: 'aggressive', units: [['Jasta 22', '1917-01', '1917-08'], ['Jasta 7', '1917-08', '1918-11']],
      bio: 'Loved his triplane so much that he kept it long after everyone else had moved on.',
      planes: { AL5: on('1917-08', '1918-02'), DR1: on('1918-02', '1918-10', { w: BLACK, f: BLACK, t: BLACK, c: BLACK }, 'black all over, with a fire-breathing god of the north wind on the side') } },
    { id: 'berthold', name: 'Hptm. Rudolf Berthold', service: 'german', country: 'Germany', kills: 44, style: 'aggressive', units: [['Jasta 18', '1917-08', '1918-03'], ['Jagdgeschwader II', '1918-03', '1918-08']],
      bio: 'A bullet shattered his right arm in 1917. He went back to flying and fighting with it anyway.',
      planes: { PF3: on('1917-08', '1917-10', { f: NAVY, c: RED }, 'red nose, dark blue fuselage and a white winged sword'), SS3: on('1918-04', '1918-05', { f: NAVY, c: RED }, 'red nose, dark blue fuselage and a white winged sword'), DV7: on('1918-05', '1918-08', { f: NAVY, c: RED }, 'red nose, dark blue fuselage and a white winged sword') } },
    { id: 'wolff', name: 'Oblt. Kurt Wolff', service: 'german', country: 'Germany', kills: 33, style: 'aggressive', units: [['Jasta 11', '1917-01', '1917-05'], ['Jasta 29', '1917-05', '1917-07'], ['Jasta 11', '1917-07', '1917-09']], died: '1917-09-15',
      bio: 'Slight, shy and deadly. He scored more than 20 victories in April 1917 alone.',
      planes: { AL3: on('1917-01', '1917-07', { f: RED, t: '#4f7a46', c: RED }, 'red, with a green tail'), DR1: on('1917-09', '1917-09') } },
    { id: 'degelow', name: 'Ltn. Carl Degelow', service: 'german', country: 'Germany', kills: 30, style: 'balanced', units: [['Jasta 7', '1917-08', '1918-05'], ['Jasta 40', '1918-05', '1918-11']],
      bio: 'Led a squadron with a white stag on its planes, and won most of his victories in the last months.',
      planes: { PF3: on('1917-08', '1918-05'), DV7: on('1918-06', '1918-11', { f: BLACK, t: WHITE, b: [WHITE] }, 'black, with a white tail and a white stag with golden antlers') } },
    { id: 'goring', name: 'Oblt. Hermann Göring', foeOnly: true, service: 'german', country: 'Germany', kills: 22, style: 'balanced', units: [['Jasta 26', '1917-02', '1917-05'], ['Jasta 27', '1917-05', '1918-07'], ['Jagdgeschwader I', '1918-07', '1918-11']],
      bio: 'The last commander of the Red Baron\'s old wing. He later became one of the top leaders of Nazi Germany, and in 1946 the Nuremberg court convicted him of war crimes and crimes against humanity.',
      planes: { AL3: on('1917-02', '1917-09', { f: BLACK, t: WHITE, c: WHITE }, 'black, with a white nose and tail'), AL5: on('1917-09', '1918-03'), DR1: on('1918-04', '1918-05', { t: WHITE, c: WHITE }, 'white nose and tail'),
        DV7: on('1918-06', '1918-11', { w: WHITE, f: WHITE, t: WHITE, c: WHITE }, 'white all over', 'He flew several, and the earlier ones had other colors.') } },
    { id: 'baumer', name: 'Ltn. Paul Bäumer', service: 'german', country: 'Germany', kills: 43, style: 'aggressive', units: [['Jasta 5', '1917-06', '1917-07'], ['Jasta 2 Boelcke', '1917-07', '1918-11']],
      bio: 'Called the Iron Eagle. A dental assistant before the war, he shot down 16 planes in one September.',
      planes: { PF3: on('1917-11', '1918-02', null, 'an edelweiss flower on the side', 'We couldn\'t confirm his plane\'s colors.'), DR1: on('1918-03', '1918-03', null, 'an edelweiss flower on the side', 'We couldn\'t confirm his plane\'s colors.'), DV7: on('1918-09', '1918-11', null, 'an edelweiss flower on the side', 'We couldn\'t confirm his plane\'s colors.') } },
    { id: 'kissenberth', name: 'Oblt. Otto Kissenberth', service: 'german', country: 'Germany', kills: 20, style: 'balanced', units: [['Jasta 23', '1917-08', '1918-05']],
      bio: 'A bespectacled engineer who even flew a captured Camel in battle.',
      planes: { AL5: on('1917-08', '1918-05', { t: BLACK }, 'black tail, and a yellow and white edelweiss on the side') } },
    { id: 'tutschek', name: 'Hptm. Adolf von Tutschek', service: 'german', country: 'Germany', kills: 27, style: 'balanced', units: [['Jasta 2 Boelcke', '1917-01', '1917-04'], ['Jasta 12', '1917-04', '1917-08'], ['Jagdgeschwader II', '1918-02', '1918-03']], died: '1918-03-15',
      bio: 'Came back from a bad shoulder wound to lead a whole wing of four squadrons.',
      planes: { AL3: on('1917-04', '1917-07'), DR1: on('1918-02', '1918-03', { w: BLACK, f: BLACK, t: BLACK, c: WHITE }, 'black all over, with a white nose') } },
    { id: 'veltjens', name: 'Ltn. Josef Veltjens', service: 'german', country: 'Germany', kills: 35, style: 'aggressive', units: [['Jasta 14', '1917-04', '1917-08'], ['Jasta 18', '1917-08', '1918-03'], ['Jasta 15', '1918-03', '1918-11']],
      bio: 'Followed Berthold from squadron to squadron and led his pilots from the front.',
      planes: { AL3: on('1917-04', '1917-08', { f: NAVY, c: RED }, 'red nose, blue fuselage and a white barbed arrow'), AL5: on('1917-08', '1918-03', { f: NAVY, c: RED }, 'red nose, blue fuselage and a white barbed arrow'), DR1: on('1918-03', '1918-05', { f: NAVY, c: RED }, 'red nose, blue fuselage and a white barbed arrow'), DV7: on('1918-05', '1918-11', { f: NAVY, c: RED }, 'red nose, blue fuselage and a white barbed arrow') } },
    { id: 'stark', name: 'Oblt. Rudolf Stark', service: 'german', country: 'Germany', kills: 11, style: 'cautious', units: [['Jasta 34', '1918-01', '1918-05'], ['Jasta 77', '1918-05', '1918-06'], ['Jasta 35', '1918-06', '1918-11']],
      bio: 'A painter and writer, whose book about his squadron is still read today.',
      planes: { PF3: on('1918-01', '1918-05'), P12: on('1918-07', '1918-11', { t: LILAC, c: LILAC, b: [LILAC] }, 'lilac nose, band and tail', 'His lilac paint is well recorded, but we couldn\'t confirm it on this type.') } },
    { id: 'lenz', name: 'Ltn. Alfred Lenz', service: 'german', country: 'Germany', kills: 6, style: 'balanced', units: [['Jasta 22', '1917-07', '1918-11']],
      bio: 'Won his last victory in the new Siemens-Schuckert and was delighted with it.', planes: { SS4: on('1918-09', '1918-11') } },
    { id: 'huffzky', name: 'Fw. Friedrich Huffzky', service: 'german', country: 'Germany', kills: 9, style: 'balanced', units: [['Schlachtstaffel 15', '1918-01', '1918-11']],
      bio: 'One half of a two-man team with gunner Gottfried Ehmann, who scored even more than he did.', planes: { HAL: on('1918-06', '1918-07') } },
  ];
  const BY = Object.fromEntries(LIST.map(a => [a.id, a])), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // Ids can come from a shared battle, so only real entries count.
  const get = (id) => typeof id === 'string' && own(BY, id) ? BY[id] : null;
  const last = (a) => a.short || a.name.split(' ').pop();
  const plane = (id, type) => { const a = get(id); return a && own(a.planes, type) ? a.planes[type] : null; };
  // Aces who flew this type, most victories first. when ('1917-09') keeps those who flew it that month.
  // Those who may only be enemies are left out unless foe is true.
  const flew = (type, when, foe = false) => LIST.filter(a => own(a.planes, type) && (foe || !a.foeOnly) && (!when || (a.planes[type].from <= when && a.planes[type].to >= when))).sort((x, y) => y.kills - x.kills);
  const CHANCE = 1 / 8; // how often an ace drops in on a dated fight that has none
  // Puts real aces in the seats. pilot.pick is an ace somebody chose for that seat; pilot.ace is who sits there in this fight.
  // Computer pilots at ace level get one who flew that plane, while there are any left. guests: an extra one may turn up. Pilots marked fixed stay as they are.
  function cast(planes, { when = null, guests = false, rand = Math.random } = {}) {
    const me = planes.find(p => p.pilot.kind === 'human'), foe = (p) => !!me && p.side !== me.side; // whether this plane is the player's enemy
    const used = new Set(), sit = (p, id, more) => { used.add(id); const a = BY[id]; return { ...p, pilot: { ...p.pilot, ...(p.pilot.kind === 'human' ? {} : { name: a.name, level: 'ace', style: a.style }), ...more, ace: id } }; };
    let out = planes.map((p) => { if (p.pilot.fixed) { if (get(p.pilot.ace)) used.add(p.pilot.ace); return p; } const { ace, guest, ...pilot } = p.pilot; return { ...p, pilot: guest ? { ...pilot, level: 'veteran' } : pilot }; });
    out = out.map(p => !p.pilot.fixed && plane(p.pilot.pick, p.type) && (foe(p) || !BY[p.pilot.pick].foeOnly) && !used.has(p.pilot.pick) && (p.pilot.kind === 'human' || p.pilot.level === 'ace') ? sit(p, p.pilot.pick) : p);
    const draw = (p, more) => { const l = flew(p.type, when, foe(p)).filter(a => !used.has(a.id)); return l.length ? sit(p, l[Math.floor(rand() * l.length)].id, more) : p; };
    out = out.map(p => p.pilot.kind === 'human' || p.pilot.fixed || p.pilot.ace || p.pilot.level !== 'ace' ? p : draw(p));
    if (guests && out.every(p => p.pilot.kind === 'human' || !p.pilot.ace) && rand() < CHANCE) {
      const open = out.map((p, i) => i).filter(i => out[i].pilot.kind !== 'human' && !out[i].pilot.fixed && flew(out[i].type, when, foe(out[i])).some(a => !used.has(a.id)));
      if (open.length) { const i = open[Math.floor(rand() * open.length)]; out[i] = draw(out[i], { guest: true }); }
    }
    return out;
  }
  return { LIST, get, last, plane, flew, cast };
})();
if (typeof module !== 'undefined') module.exports = Aces;
