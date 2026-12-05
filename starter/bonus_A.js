// Bonus A : cercles proportionnels, carte bivariée, cartogramme de Dorling.
import {AUTEUR, DATE, SOURCE_RGPH, SOURCE_LIMITES, fEntier, f1, fPct, charger, versMap, joindre, verifierJointure,
        classer, creerCarte, formesCarton, nommerWilayas, legendeClasses} from "./commun.js";

const [lignes, geoBrut, table] = await charger(["../data/dataset.csv", "../data/geographic_data.geojson", "table_correspondance.csv"]);
const geo = rembobinerPourD3(geoBrut);
const wilayas = joindre(geo, lignes, versMap(table));
if (!verifierJointure(wilayas)) throw new Error("Jointure incomplète");
const national = lignes.find(d => d.wilaya === "Total");
const get = nom => wilayas.find(w => w.nom === nom);

// ---------- Palier 1 : cercles proportionnels ----------
{
  const svg = d3.select("#carte-cercles").append("svg").attr("role", "img")
    .attr("aria-label", "Cercles proportionnels au nombre de personnes en emploi par wilaya");
  const fond = creerCarte(svg, geo);
  fond.gCarte.selectAll("path").data(wilayas).join("path").attr("class", "wilaya").attr("fill", "#eceef1").attr("d", d => fond.chemin(d.feature));
  fond.gCarton.selectAll("path").data(formesCarton(wilayas)).join("path").attr("class", "wilaya").attr("fill", "#eceef1").attr("d", d => fond.cheminCarton(d.feature));
  nommerWilayas(fond, wilayas).select(".val-carton").text(d => fEntier(d.occupes_14_64));
  // scaleSqrt : l'AIRE du cercle est proportionnelle au nombre (le rayon varie comme la racine)
  const r = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.occupes_14_64)]).range([0, 38]);
  svg.append("g").selectAll("circle").data([...wilayas].sort((a, b) => b.occupes_14_64 - a.occupes_14_64)).join("circle")
    .attr("class", "cercle").attr("fill", "#3f6fa8").attr("transform", d => `translate(${fond.position(d)})`).attr("r", d => r(d.occupes_14_64))
    .append("title").text(d => `${d.nom} : ${fEntier(d.occupes_14_64)} personnes en emploi`);
  // Légende de taille exacte : 3 cercles de référence avec la même échelle r
  const refs = [10000, 50000, 130000], x0 = fond.L - 120, base = 200;
  const leg = svg.append("g").attr("class", "annotation");
  leg.append("text").attr("x", x0 - 40).attr("y", base - 2 * r(refs[2]) - 14).append("tspan").attr("class", "fort").text("Personnes en emploi");
  leg.selectAll("circle").data(refs).join("circle").attr("cx", x0).attr("cy", v => base - r(v)).attr("r", r)
    .attr("fill", "none").attr("stroke", "#5b6372");
  leg.selectAll("line").data(refs).join("line").attr("x1", x0).attr("x2", x0 + r(refs[2]) + 12)
    .attr("y1", v => base - 2 * r(v)).attr("y2", v => base - 2 * r(v)).style("stroke", "#9aa0ab");
  leg.selectAll("text.v").data(refs).join("text").attr("class", "v").attr("x", x0 + r(refs[2]) + 15)
    .attr("y", v => base - 2 * r(v)).attr("dy", "0.35em").text(v => fEntier(v));
}

// ---------- Palier 2 : carte bivariée 3 × 3 ----------
const SEUILS_ACT = [50, 60], SEUILS_CHO = [21, 30];
// Palette bivariée (J. Stevens) : colonne = activité (vers le bleu-vert), ligne = chômage (vers le rose)
const PALETTE_BI = [["#e8e8e8", "#ace4e4", "#5ac8c8"], ["#dfb0d6", "#a5add3", "#5698b9"], ["#be64ac", "#8c62aa", "#3b4994"]];
const classeAct = d3.scaleThreshold().domain(SEUILS_ACT).range([0, 1, 2]);
const classeCho = d3.scaleThreshold().domain(SEUILS_CHO).range([0, 1, 2]);
const couleurBi = w => PALETTE_BI[classeCho(w.taux_chomage_14_64)][classeAct(w.taux_activite_14_64)];
{
  const svg = d3.select("#carte-bivariee").append("svg").attr("role", "img").attr("aria-label", "Carte bivariée chômage et activité");
  const fond = creerCarte(svg, geo);
  const titre = d => `${d.nom} : chômage ${fPct(d.taux_chomage_14_64)}, activité ${fPct(d.taux_activite_14_64)}`;
  fond.gCarte.selectAll("path").data(wilayas).join("path").attr("class", "wilaya").attr("fill", couleurBi)
    .attr("d", d => fond.chemin(d.feature)).append("title").text(titre);
  fond.gCarton.selectAll("path").data(formesCarton(wilayas)).join("path").attr("class", "wilaya").attr("fill", couleurBi)
    .attr("d", d => fond.cheminCarton(d.feature)).append("title").text(titre);
  nommerWilayas(fond, wilayas);
  // Légende carrée : chaque case dit combien de wilayas elle contient
  const c = 46, m = 74, L = m + 3 * c + 20, H = 3 * c + 70;
  const leg = d3.select("#legende-bivariee").append("svg").attr("class", "leg-bi").attr("viewBox", [0, 0, L, H]).style("max-width", "240px");
  const cases = d3.cross([0, 1, 2], [0, 1, 2]);
  const g = leg.selectAll("g").data(cases).join("g").attr("transform", ([ch, ac]) => `translate(${m + ac * c},${10 + (2 - ch) * c})`);
  g.append("rect").attr("width", c - 2).attr("height", c - 2).attr("fill", ([ch, ac]) => PALETTE_BI[ch][ac]);
  g.append("text").attr("x", c / 2 - 1).attr("y", c / 2).attr("dy", "0.35em").attr("text-anchor", "middle")
    .text(([ch, ac]) => wilayas.filter(w => classeCho(w.taux_chomage_14_64) === ch && classeAct(w.taux_activite_14_64) === ac).length || "");
  const yb = 10 + 3 * c;
  leg.append("text").attr("x", m + 1.5 * c).attr("y", yb + 34).attr("text-anchor", "middle").text("Activité →");
  ["< 50", "50–60", "≥ 60"].forEach((t, i) => leg.append("text").attr("x", m + i * c + c / 2).attr("y", yb + 14).attr("text-anchor", "middle").text(t + " %"));
  leg.append("text").attr("transform", `translate(10,${10 + 1.5 * c}) rotate(-90)`).attr("text-anchor", "middle").text("Chômage →");
  ["< 21", "21–30", "≥ 30"].forEach((t, i) => leg.append("text").attr("x", m - 4).attr("y", 10 + (2 - i) * c + c / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(t + " %"));
  leg.append("text").attr("x", 0).attr("y", H - 6).style("fill", "#5b6372").text("chiffre = nombre de wilayas");
  const a = get("Adrar"), hc = get("Hodh Chargui"), nkn = get("Nouakchott Nord");
  d3.select("#texte-bivariee").html(`<b>Combinaison inattendue : l'Adrar.</b> C'est la seule wilaya de la case rose, en haut à gauche
    de la légende : chômage élevé (${fPct(a.taux_chomage_14_64)}) avec une activité faible (${fPct(a.taux_activite_14_64)}).
    D'habitude, les wilayas à faible activité ont un chômage bas (Hodh Chargui : activité ${fPct(hc.taux_activite_14_64)},
    chômage ${fPct(hc.taux_chomage_14_64)}, case gris clair), et le chômage élevé va avec une activité moyenne (Nouakchott Nord :
    ${fPct(nkn.taux_activite_14_64)} et ${fPct(nkn.taux_chomage_14_64)}). La légende carrée le montre : dans la colonne « activité &lt; 50 % »,
    8 wilayas sont dans les deux cases du bas, l'Adrar est seul en haut. Limite : l'Adrar ne compte que ${fEntier(a.actifs_14_64)} actifs.`);
}

// ---------- Palier 3 : Dorling ----------
{
  const L = 800, H = 700;
  const svg = d3.select("#dorling").append("svg").attr("class", "dorling").attr("viewBox", [0, 0, L, H]).attr("role", "img")
    .attr("aria-label", "Cartogramme de Dorling : un cercle par wilaya, aire proportionnelle à la population de 14-64 ans");
  const projection = d3.geoEqualEarth().fitExtent([[60, 40], [L - 60, H - 40]], geo);
  const chemin = d3.geoPath(projection);
  svg.append("g").selectAll("path").data(geo.features).join("path").attr("d", chemin).attr("fill", "#f1f2f4").attr("stroke", "#d5d8de");
  const r = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.pop_14_64)]).range([0, 60]);
  const noeuds = wilayas.map(w => { const [x, y] = chemin.centroid(w.feature); return {w, x, y, x0: x, y0: y, r: r(w.pop_14_64)}; });
  // Chaque cercle est attiré vers le centroïde de sa wilaya et repoussé par les autres (pas de chevauchement)
  d3.forceSimulation(noeuds)
    .force("x", d3.forceX(d => d.x0).strength(0.4))
    .force("y", d3.forceY(d => d.y0).strength(0.4))
    .force("collide", d3.forceCollide(d => d.r + 1.5).iterations(4))
    .stop().tick(300);
  for (const d of noeuds) {   // garder les cercles dans le cadre
    d.x = Math.max(d.r + 2, Math.min(L - d.r - 2, d.x));
    d.y = Math.max(d.r + 2, Math.min(H - d.r - 2, d.y));
  }
  const cl = classer(wilayas.map(w => w.taux_occupation_14_64), "jenks", 5, d3.schemeBlues[5]);
  const g = svg.append("g").selectAll("g").data(noeuds).join("g").attr("transform", d => `translate(${d.x},${d.y})`);
  g.append("circle").attr("r", d => d.r).attr("fill", d => cl.echelle(d.w.taux_occupation_14_64))
    .append("title").text(d => `${d.w.nom} : ${fEntier(d.w.pop_14_64)} personnes de 14-64 ans ; taux d'occupation ${fPct(d.w.taux_occupation_14_64)}`);
  // Étiquettes dans un calque au-dessus de tous les cercles ; à droite des petits cercles
  const e = svg.append("g").selectAll("text").data(noeuds).join("text")
    .attr("transform", d => d.r > 22 ? `translate(${d.x},${d.y})` : `translate(${d.x + d.r + 4},${d.y})`)
    .style("text-anchor", d => d.r > 22 ? "middle" : "start");
  e.append("tspan").attr("x", 0).attr("dy", d => d.r > 22 ? "-0.2em" : "0.35em").text(d => d.w.nom.replace("Nouakchott", "NKC"));
  e.append("tspan").attr("x", d => d.r > 22 ? 0 : null).attr("dx", d => d.r > 22 ? null : 4)
    .attr("dy", d => d.r > 22 ? "1.2em" : 0).text(d => fPct(d.w.taux_occupation_14_64));
  legendeClasses("#legende-dorling", cl, {titre: "Couleur : taux d'occupation des 14-64 ans (%), classes de Jenks ; aire = population de 14-64 ans ; NKC = Nouakchott"});
  const nkc = wilayas.filter(w => w.nom.startsWith("Nouakchott"));
  d3.select("#texte-dorling").html(`<b>Ce que montre le Dorling et que la carte en aplats cache :</b> les trois wilayas de Nouakchott
    (${fPct(100 * d3.sum(nkc, w => w.pop_14_64) / national.pop_14_64)} des 14-64 ans) deviennent les plus gros cercles, alors qu'en aplats
    elles sont presque invisibles ; à l'inverse, Tiris Zemmour et l'Adrar, immenses mais peu peuplés, deviennent de petits cercles.
    Le Dorling montre donc combien de personnes vivent derrière chaque couleur. <b>Ce qu'il cache :</b> la forme et la position exacte
    des wilayas (les cercles sont déplacés), et il est plus difficile à lire pour un lecteur qui ne connaît pas le pays.
    La carte en aplats reste meilleure pour situer, le Dorling pour peser.`);
}

d3.select("#source").html(`Source : ${SOURCE_RGPH} ; ${SOURCE_LIMITES}. Projection Equal Earth. Réalisation : ${AUTEUR}, ${DATE}.`);
d3.select("#etat").remove();
