// Outfit tags per item number, taken from the photos. Materials are partly guesses.
// w: warmth 1 light, 2 medium, 3 warm. d: dressiness 1 home, 2 casual, 3 smart casual, 4 smart.
// c: main colour. flags: p = pattern or big print, s = sport, h = high summer only, k = has a collar, z = zip, so the layer under it shows, t = tie.
const raw = `
15 1 2 white; 17 1 2 white p; 21 1 2 navy; 24 1 2 blue sk; 100 1 2 white sk; 101 1 2 navy sk; 25 2 3 grey k; 31 1 2 cream p; 32 1 3 cream k; 54 1 2 white p; 55 1 2 grey;
57 1 2 white p; 58 1 3 blue k; 59 1 2 navy; 60 1 2 white p; 61 1 2 navy; 62 1 2 black s; 63 1 2 white; 64 1 1 cream ps; 65 1 2 white; 97 1 2 navy;
1 1 3 pink k; 18 1 3 sky k; 20 1 3 yellow k; 23 1 3 coral k; 33 1 3 navy k; 44 1 2 green pk; 45 1 3 sky pk; 46 1 3 beige pk; 49 2 3 green k;
2 3 2 navy; 3 2 2 navy s; 9 2 2 navy; 14 2 2 beige; 19 2 2 black; 22 2 1 blue p; 26 3 2 navy pz; 28 2 2 cream; 52 2 2 white; 53 2 2 sky p;
56 2 2 red; 93 2 2 red; 94 2 2 blue sz; 95 2 2 cream pz;
10 2 2 burgundy pk; 11 2 3 coral; 12 2 2 navy; 13 3 3 black; 16 3 3 sky; 27 3 2 brown p; 29 2 3 beige; 30 2 3 sky; 51 3 3 taupe; 66 2 2 navy; 67 2 3 brown;
4 2 2 denim; 5 2 3 grey; 6 2 3 taupe; 7 2 3 denim; 8 1 1 navy h; 34 1 1 navy h; 35 1 1 navy h; 36 1 2 white h; 37 1 2 beige h; 38 1 1 black s; 39 2 3 white; 96 2 3 denim;
40 1 2 white h; 41 1 2 sky ph; 42 1 3 white h; 43 1 2 beige h;
71 3 4 brown p; 74 1 2 black; 75 1 3 cream; 76 1 3 navy s; 78 2 3 brown; 79 1 3 taupe; 102 2 2 navy s;
47 1 2 navy; 48 1 3 brown; 80 1 2 white s; 81 1 3 white; 82 1 2 blue; 99 1 1 navy h;
69 3 2 black; 70 1 2 pink; 73 1 2 beige p; 77 3 3 grey; 83 1 2 white s; 84 1 2 burgundy; 85 1 2 grey s; 87 3 1 black; 88 1 2 blue ph; 89 3 2 navy s; 90 3 2 navy s; 91 3 4 brown; 92 3 2 navy; 98 1 2 white;
50 1 4 red pt; 68 3 3 red p; 72 3 3 brown; 86 3 3 beige p`;
export const TAGS = new Map(raw.split(";").map((r) => {
  const [id, w, d, c, f = ""] = r.trim().split(/\s+/);
  return [Number(id), { w: Number(w), d: Number(d), c, pattern: f.includes("p"), sport: f.includes("s"), summer: f.includes("h"), collar: f.includes("k"), zip: f.includes("z"), tie: f.includes("t") }];
}));
