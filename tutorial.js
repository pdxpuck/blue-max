'use strict';
// The guided duel. For the first four turns the enemy follows a script and the lesson allows one move, so the dice (from
// a fixed seed) and every position are known. After that the player flies freely against a beginner.
const Tutorial = (() => {
  const at = (c, r, h) => ({ q: c - Math.floor(r / 2), r, h });
  const setup = { tutorial: true, rules: 'standard', fuel: 2, board: 'small', seed: 25, planes: [
    { type: 'SE5', side: 'allied', at: at(2, 8, 0), pilot: { id: 'me', name: 'You', kind: 'human' } },
    { type: 'AL3', side: 'central', at: at(6, 6, 0), pilot: { id: null, name: 'Uffz. Sperling', kind: 'ai', level: 'rookie', style: 'cautious', fixed: true } }] };
  // The enemy's move on each scripted turn.
  const FOE = { 1: '2S1', 2: '2S1', 3: '2S1', 4: '8L1' };
  // want: the one move the lesson allows. Cards without it wait for Next, and the last one lets the player fly freely.
  // text may be a function of the last shot the player fired.
  const hit = (s) => s && s.blue + s.red > 0;
  const CARDS = [
    { title: 'Welcome aboard', text: 'You fly the S.E.5a outlined in blue. The Albatros outlined in red is flown by a beginner who hasn\'t seen you. Each turn you both pick a move, and then both planes fly at the same time.' },
    { title: 'Fly straight', want: '3S2', text: 'The chart shows every move your plane can make, and the arrow is where you end up. Pick <b>3S2</b>, then press Commit. The 3 is its number, S means straight, and 2 is both how far you go and the fuel you use.' },
    { title: 'Turn toward the enemy', want: '14L2', text: 'He is ahead of you, off to the left. Pick <b>14L2</b>: one hex forward, one to the left, and you end up facing left. The map shows it before you commit.' },
    { title: 'Line up your guns', want: '14R2', text: 'Your guns point straight ahead and reach 3 hexes. They fire by themselves after both planes have moved, so aim for where he will be. He is in no hurry. <b>14R2</b> brings you in right behind him.' },
    { title: 'Your first shot', text: (s) => `${hit(s) ? 'You hit him!' : 'You fired, but missed this time.'} Shots are best up close and from straight behind. Light hits do a little damage and heavy hits do a lot. You can't see how badly he is hurt, only the hits you scored.` },
    { title: 'Tail him', want: '12S2', text: 'You are behind him and close, so you are <b>tailing</b> him. That tells you which way he goes before you choose: the blue box above the chart says left. <b>12S2</b> flies straight, then swings your nose left to follow.' },
    { title: 'Know your limits', text: (s) => `${hit(s) ? 'Another hit!' : 'Close!'} Your speed can only change by 1 each turn, so some moves are faded. Tap a faded move to see why. The restricted moves at the bottom need plain straight flight the turn before.` },
    { title: 'Short or long bursts', text: 'The three boxes beside Commit set how long you fire at each distance. Long bursts hit harder, but your guns may jam. If they do, fly straight until they clear.' },
    { title: 'Finish the fight', free: true, text: 'He knows you are there now, and you can fly any move you like. Stay behind him, keep him within 3 hexes, and don\'t let him get behind you.' },
  ];
  return { setup, FOE, CARDS };
})();
if (typeof module !== 'undefined') module.exports = Tutorial;
