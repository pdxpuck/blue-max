'use strict';
// Invented pilot names, by the air service that flew each plane. Real aces are left out on purpose; they come later.
const Names = (() => {
  const list = (s) => s.trim().split(/\s+/);
  const LISTS = {
    british: { ranks: ['Lt.', '2nd Lt.', 'Capt.', 'Lt.', 'Sgt.'], names: list(`Ashworth Merrick Pembry Hargrove Tolliver Wexcombe Lindqvist Aldersey Bickerstaffe Blenkinsop Brackley Cathcart
      Chilcott Cresswell Dalrymple Danvers Dunmore Eastwick Elphick Fairweather Farthing Gathercole Glanville Greenhalgh Haverstock Hebblethwaite Hollis Inskip Jessop Kerslake
      Kinnaird Langridge Lockwood Lydgate Maitland Marchbanks Netherby Northcote Oakeshott Osgood Paignton Penhaligon Pettigrew Quarles Ravenhill Rushworth Sallow Satterthwaite
      Selwyn Shackley Stannard Tamworth Thackeray Threlfall Trevanion Underhill Venables Wainscott Weatherby Whitcombe Winstanley Wycherley Yardley`) },
    french: { ranks: ['Sgt.', 'Adj.', 'S/Lt.', 'Lt.', 'Cpl.'], names: list(`Duvallier Marchand Beaumont Archambault Aubertin Barbeau Bellerose Boisvert Bonnefoy Cazenave Charbonneau Clermont Corbeau Dampierre
      Delacourt Desrosiers Dufresne Escoffier Fauchier Ferrand Fontenay Gauthrin Garnier Hautefort Jolivet Lachance Lamoureux Lavigne Leclair Malherbe Montclair Morvan Peyrelade Perrault
      Poirier Rochefort Roucoule Sauvage Tessier Thibault Valcourt Vasseur Verdier`) },
    american: { ranks: ['Lt.', '1st Lt.', '2nd Lt.', 'Capt.', 'Lt.'], names: list(`Abernathy Ballinger Birdsong Calloway Cartwright Culpepper Dillard Eastman Fairbanks Gentry Goodnight Halloran Hathaway Hollister Kimball
      Lathrop Ledbetter Mayhew McAllister McCready Norwood Overstreet Pickering Prescott Ransom Ridgeway Rutledge Sheridan Stillwell Stockton Sutter Tisdale Underwood Vandermeer
      Whitaker Winslade Woodruff Yancey`) },
    german: { ranks: ['Ltn.', 'Ltn.', 'Oblt.', 'Vfw.', 'Uffz.', 'Ltn.'], names: list(`Brandauer Kessling Rohrmann Steinhoff Dornfeld Weidlich Hallgarten Trautwein Ebersold Falkenrath Achterberg Altenburg Aschenbach Birkenfeld
      Blankenagel Bodenstein Breitkopf Dannenberg Diefenbach Drexler Eichendorff Eisenhart Engelbrecht Erlenbach Feldhaus Finkenau Freudenthal Gerstenberg Goldammer Grafenhorst Greifenklau
      Grunewald Hagedorn Hartenstein Haselbach Hellmann Hohenfels Holzapfel Hornbostel Ilmenau Kaltenbach Kirchhoff Klingemann Kranzler Kreuzberg Lamprecht Lauterbach Leuchtner Lichtenau
      Lindenthal Markgraf Meerbach Morgenroth Nachtigall Niederhausen Oberhauser Ostermann Petersdorf Rabenau Rautenberg Reichardt Riedesel Rosenkranz Sandrock Schallenbach Schwarzkopf
      Seidlitz Silbermann Sonnenfeld Spangenberg Stahlberg Steinbrecher Sturmfels Tannhauser Uhlenbrock Vogelsang Wachsmuth Waldhauer Wallenrodt Weissenborn Wiesengrund Wintergerst
      Wolkenstein Zimmerling Zollern`) },
  };
  // Which services flew each plane. Every Central plane is German.
  const FLEW = { N17: ['french', 'british'], N28: ['american'], SP7: ['french'], S13: ['french', 'american'] };
  const LONG = 60; // how many recent names to keep out of the next fights
  // One name for each plane type in the list, all different. recent holds surnames from earlier fights, newest last:
  // those are used only when nothing else is left, oldest first. Returns the names and the new list of recent surnames.
  function deal(types, isAllied, recent = [], rand = Math.random) {
    const used = new Set(), pick = (l) => l[Math.floor(rand() * l.length)];
    const names = types.map((t, i) => {
      const L = LISTS[isAllied[i] ? pick(FLEW[t] || ['british']) : 'german'], free = L.names.filter(n => !used.has(n));
      const fresh = free.filter(n => !recent.includes(n)), last = fresh.length ? pick(fresh) : free.sort((a, b) => recent.lastIndexOf(a) - recent.lastIndexOf(b))[0];
      used.add(last); return `${pick(L.ranks)} ${last}`;
    });
    return { names, recent: [...recent.filter(n => !used.has(n)), ...used].slice(-LONG) };
  }
  return { LISTS, deal };
})();
if (typeof module !== 'undefined') module.exports = Names;
