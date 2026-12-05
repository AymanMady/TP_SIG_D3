// Partie 2 : Mon récit interactif en D3.
// Un seul état partagé (etat), une seule fonction qui le modifie (changer), une seule fonction qui
// redessine toutes les vues (mettreAJour). Aucune vue ne « surveille » l'autre.
import {AUTEUR, DATE, SOURCE_RGPH, SOURCE_LIMITES, fr, fEntier, f1, fPct, fPts, charger, versMap, joindre,
        verifierJointure, classer, creerCarte, formesCarton, nommerWilayas, legendeClasses} from "./commun.js";

const [lignes, geoBrut, table] = await charger([
  "../data/dataset.csv", "../data/geographic_data.geojson", "table_correspondance.csv"]);
const geo = rembobinerPourD3(geoBrut);
const wilayas = joindre(geo, lignes, versMap(table));   // jointure à gauche, vérifiée (partie 1)
if (!verifierJointure(wilayas)) throw new Error("Jointure incomplète : voir le message dans la page.");
const national = lignes.find(d => d.wilaya === "Total");
national.chomeurs = national.actifs_14_64 - national.occupes_14_64;
const parCode = new Map(wilayas.map(w => [w.pcode, w]));
const SEUIL_PETITE_POP = 50000;   // en dessous, j'affiche un avertissement (annoncé dans la page)

// ======================= État partagé =======================
const p = new URLSearchParams(location.search);   // permet de rouvrir un état précis (captures)
const etat = {
  indicateur: p.get("indicateur") ?? "occupation",  // occupation | chomage
  mesure: p.get("mesure") ?? "taux",                // taux | effectifs
  milieu: p.get("milieu") ?? "ensemble",            // ensemble | urbain | rural (chômage seulement)
  axeX: p.get("x") ?? "universite",                 // axe horizontal du nuage
  survol: null,                                     // P-code survolé
  selection: (p.get("sel")?.split(",") ?? []).filter(c => parCode.has(c)).slice(-2),  // 0, 1 ou 2 P-codes
  brosse: null                                      // Set de P-codes sélectionnés au rectangle, ou null
};

// La SEULE fonction qui modifie l'état.
function changer(modif) {
  const structure = ["indicateur", "mesure", "milieu", "axeX"].some(k => k in modif && modif[k] !== etat[k]);
  Object.assign(etat, modif);
  if (etat.indicateur === "occupation" || etat.mesure === "effectifs") etat.milieu = "ensemble"; // pas d'effectifs par milieu
  mettreAJour(structure);
}
function basculerSelection(pcode) {
  const s = etat.selection.includes(pcode) ? etat.selection.filter(c => c !== pcode)
                                           : [...etat.selection, pcode].slice(-2);  // 3e clic : remplace la plus ancienne
  changer({selection: s});
}

// ======================= Lecture des valeurs selon l'état =======================
const SUFFIXE = {ensemble: "", urbain: "_urbain", rural: "_rural"};
const taux = w => etat.indicateur === "occupation" ? w.taux_occupation_14_64 : w["taux_chomage_14_64" + SUFFIXE[etat.milieu]];
const effectif = w => etat.indicateur === "occupation" ? w.occupes_14_64 : w.chomeurs;
const valeur = w => etat.mesure === "taux" ? taux(w) : effectif(w);
const fValeur = v => v == null ? "sans objet" : etat.mesure === "taux" ? fPct(v) : fEntier(v);
function popConcernee(w) {
  if (etat.indicateur === "occupation") return w.pop_14_64;
  if (etat.milieu === "ensemble") return w.actifs_14_64;
  return etat.milieu === "urbain" ? w.population_urbaine : w.population_rurale;
}
const petitePop = w => taux(w) != null && popConcernee(w) < SEUIL_PETITE_POP;
function libelles() {
  const m = etat.milieu === "ensemble" ? "" : ` en milieu ${etat.milieu}`;
  if (etat.indicateur === "occupation") return etat.mesure === "taux"
    ? {titre: "Part des 14-64 ans en emploi, 2023", st: "Taux d'occupation = occupés ÷ population de 14-64 ans, en %.", court: "Taux d'occupation"}
    : {titre: "Nombre de personnes de 14-64 ans en emploi, 2023", st: "Aire du cercle = nombre de personnes en emploi ; couleur = taux d'occupation.", court: "Taux d'occupation"};
  return etat.mesure === "taux"
    ? {titre: `Taux de chômage déclaré${m}, 14-64 ans, 2023`, st: "Chômeurs ÷ actifs (occupés + chômeurs), en %. Plus foncé = plus de chômage.", court: `Chômage déclaré${m}`}
    : {titre: "Nombre de chômeurs déclarés de 14-64 ans, 2023", st: "Aire du cercle = nombre de chômeurs ; couleur = taux de chômage.", court: "Chômage déclaré"};
}

// ======================= Infobulle (souris, clavier, toucher) =======================
const bulle = d3.select("#infobulle");
function montrerInfobulle(d) {
  const v = taux(d), lib = libelles();
  let h = `<b>${d.nom}</b><br>`;
  h += v == null ? `${lib.court} : <b>sans objet</b> (wilaya 100 % urbaine, pas de milieu rural)<br>`
                 : `${lib.court} : <b>${fPct(v)}</b> (pays : ${fPct(taux(national))})<br>`;
  if (etat.indicateur === "occupation") h += `${fEntier(d.occupes_14_64)} personnes en emploi sur ${fEntier(d.pop_14_64)} de 14-64 ans`;
  else if (etat.milieu === "ensemble") h += `${fEntier(d.chomeurs)} chômeurs sur ${fEntier(d.actifs_14_64)} actifs de 14-64 ans`;
  else if (v != null) h += `Population du milieu ${etat.milieu} : ${fEntier(popConcernee(d))} habitants (tous âges)`;
  if (petitePop(d)) h += `<br>⚠ moins de ${fEntier(SEUIL_PETITE_POP)} personnes concernées : à lire avec prudence`;
  bulle.html(h + "<br><small>Clic ou Entrée : comparer</small>").style("opacity", 1);
}
function placerInfobulle(x, y) {
  const l = bulle.node().offsetWidth;
  bulle.style("left", (x + 14 + l > window.scrollX + innerWidth ? x - l - 10 : x + 14) + "px").style("top", (y + 12) + "px");
}
const cacherInfobulle = () => bulle.style("opacity", 0);

// Mêmes événements pour toutes les vues : elles ne font que changer l'état.
function brancher(sel, focusable) {
  sel.on("pointerenter", (e, d) => { changer({survol: d.pcode}); montrerInfobulle(d); placerInfobulle(e.pageX, e.pageY); })
     .on("pointermove", e => placerInfobulle(e.pageX, e.pageY))
     .on("pointerleave", () => { changer({survol: null}); cacherInfobulle(); })
     .on("click", (e, d) => basculerSelection(d.pcode));          // au toucher, un tap = un clic : il sélectionne
  if (focusable) sel.attr("tabindex", 0).attr("role", "button")
     .on("focus", function (e, d) {
       changer({survol: d.pcode}); montrerInfobulle(d);
       const r = this.getBoundingClientRect(); placerInfobulle(r.right + scrollX, r.top + scrollY);
     })
     .on("blur", () => { changer({survol: null}); cacherInfobulle(); })
     .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); basculerSelection(d.pcode); } });
}

// ======================= Vue 1 : la carte =======================
const svgCarte = d3.select("#carte").append("svg").attr("role", "group").attr("aria-label", "Carte des 15 wilayas");
const fond = creerCarte(svgCarte, geo);
const formes = fond.gCarte.selectAll("path").data(wilayas, d => d.pcode).join("path")
  .attr("class", "wilaya").attr("d", d => fond.chemin(d.feature)).call(brancher, true);
const formesNK = fond.gCarton.selectAll("path").data(formesCarton(wilayas), d => d.pcode).join("path")
  .attr("class", "wilaya").attr("d", d => fond.cheminCarton(d.feature)).call(brancher, false);
const etiqCarton = nommerWilayas(fond, wilayas);
const gCercles = svgCarte.append("g");

// ======================= Vue 2 : le classement en barres =======================
const mb = {haut: 26, droite: 70, bas: 28, gauche: 150};
const Lb = 520, Hb = mb.haut + 15 * 25 + mb.bas;
const svgBarres = d3.select("#barres").append("svg").attr("viewBox", [0, 0, Lb, Hb]).attr("role", "group").attr("aria-label", "Classement des wilayas");
const xB = d3.scaleLinear().range([mb.gauche, Lb - mb.droite]);
const yB = d3.scaleBand().range([mb.haut, Hb - mb.bas]).padding(0.2);
const gAxeB = svgBarres.append("g").attr("class", "axe").attr("transform", `translate(0,${Hb - mb.bas})`);
const gRef = svgBarres.append("g");      // trait national sous les barres
const gBarres = svgBarres.append("g");

// ======================= Vue 3 : le nuage de points (contre-exemple) =======================
const AXES_X = {
  universite: {lib: "Part de niveau université, 10 ans et + (%, échelle logarithmique)", v: w => 100 * w.part_universite_10_plus, log: true},
  aucun: {lib: "Part sans aucun niveau d'études, 10 ans et + (%)", v: w => 100 * w.part_aucun_niveau_10_plus},
  urbain: {lib: "Part de la population urbaine (%)", v: w => 100 * w.population_urbaine / w.population}
};
const mn = {haut: 14, droite: 24, bas: 46, gauche: 54};
const Ln = 760, Hn = 400;
const svgNuage = d3.select("#nuage").append("svg").attr("viewBox", [0, 0, Ln, Hn]);
const gAxeXN = svgNuage.append("g").attr("class", "axe").attr("transform", `translate(0,${Hn - mn.bas})`);
const gAxeYN = svgNuage.append("g").attr("class", "axe").attr("transform", `translate(${mn.gauche},0)`);
const titreXN = svgNuage.append("text").attr("class", "ref-texte").attr("x", Ln - mn.droite).attr("y", Hn - 8).attr("text-anchor", "end");
const titreYN = svgNuage.append("text").attr("class", "ref-texte").attr("x", mn.gauche + 4).attr("y", mn.haut + 4);
const gBrosse = svgNuage.append("g");                   // sous les points : le survol des points reste possible
const gPoints = svgNuage.append("g");
const gEtiq = svgNuage.append("g");
const rN = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.pop_14_64)]).range([0, 22]);
let xN, yN;
const points = gPoints.selectAll("circle").data([...wilayas].sort((a, b) => b.pop_14_64 - a.pop_14_64), d => d.pcode)
  .join("circle").attr("class", "point").attr("r", d => rN(d.pop_14_64)).call(brancher, false);
const brosse = d3.brush().extent([[mn.gauche, mn.haut], [Ln - mn.droite, Hn - mn.bas]])
  .on("brush end", ({selection, sourceEvent}) => {
    if (!sourceEvent) return;                            // déplacement programmé : on ignore
    if (!selection) { changer({brosse: null}); return; }
    const [[x0, y0], [x1, y1]] = selection;
    changer({brosse: new Set(wilayas.filter(w => {
      const px = xN(AXES_X[etat.axeX].v(w)), py = yN(tauxEnsemble(w));
      return x0 <= px && px <= x1 && y0 <= py && py <= y1;
    }).map(w => w.pcode))});
  });
gBrosse.call(brosse);
const tauxEnsemble = w => etat.indicateur === "occupation" ? w.taux_occupation_14_64 : w.taux_chomage_14_64;
const TOUJOURS_NOMMES = new Set(["Inchiri", "Nouakchott Ouest", "Nouakchott Nord", "Adrar", "Hodh Chargui", "Tiris Zemmour"]);

// r de Pearson (pour dire au lecteur la force de l'association, sans en tirer de cause)
function pearson(a, b) {
  const ma = d3.mean(a), mb2 = d3.mean(b);
  return d3.sum(a, (x, i) => (x - ma) * (b[i] - mb2)) /
         Math.sqrt(d3.sum(a, x => (x - ma) ** 2) * d3.sum(b, y => (y - mb2) ** 2));
}

// ======================= Vue 4 : petits multiples femmes / hommes (bonus B3) =======================
const PANNEAUX = [
  {cle: "taux_activite_14_64_femmes", titre: "Taux d'activité, femmes", ligne: "activite", max: 90},
  {cle: "taux_activite_14_64_hommes", titre: "Taux d'activité, hommes", ligne: "activite", max: 90},
  {cle: "taux_chomage_14_64_femmes", titre: "Taux de chômage, femmes", ligne: "chomage", max: 60},
  {cle: "taux_chomage_14_64_hommes", titre: "Taux de chômage, hommes", ligne: "chomage", max: 60}
];
const ordrePM = {
  activite: [...wilayas].sort((a, b) => b.taux_activite_14_64_femmes - a.taux_activite_14_64_femmes).map(w => w.pcode),
  chomage: [...wilayas].sort((a, b) => b.taux_chomage_14_64_femmes - a.taux_chomage_14_64_femmes).map(w => w.pcode)
};
const barresPM = [];
for (const pan of PANNEAUX) {
  const m = {haut: 22, droite: 44, bas: 22, gauche: 118}, L = 380, H = m.haut + 15 * 15 + m.bas;
  const div = d3.select("#petits-multiples").append("div").attr("class", "panneau pm");
  div.append("h3").text(pan.titre);
  const svg = div.append("svg").attr("viewBox", [0, 0, L, H]);
  const x = d3.scaleLinear().domain([0, pan.max]).range([m.gauche, L - m.droite]);   // même échelle sur la ligne
  const y = d3.scaleBand().domain(ordrePM[pan.ligne]).range([m.haut, H - m.bas]).padding(0.25);
  svg.append("g").attr("class", "axe").attr("transform", `translate(0,${H - m.bas})`)
    .call(d3.axisBottom(x).ticks(4).tickFormat(d => d + " %"));
  const g = svg.append("g").selectAll("g").data(wilayas, d => d.pcode).join("g")
    .attr("transform", d => `translate(0,${y(d.pcode)})`).call(brancher, false);
  g.append("rect").attr("class", "barre-pm").attr("x", x(0)).attr("height", y.bandwidth()).attr("width", d => x(d[pan.cle]) - x(0));
  g.append("text").attr("x", m.gauche - 4).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end").text(d => d.nom);
  g.append("text").attr("x", d => x(d[pan.cle]) + 3).attr("y", y.bandwidth() / 2).attr("dy", "0.35em").style("fill", "#5b6372").text(d => f1(d[pan.cle]));
  const vn = national[pan.cle];
  svg.append("line").attr("class", "ligne-ref").attr("x1", x(vn)).attr("x2", x(vn)).attr("y1", m.haut - 4).attr("y2", H - m.bas);
  svg.append("text").attr("class", "ref-texte").attr("x", x(vn)).attr("y", m.haut - 8).attr("text-anchor", "middle").text(`Pays : ${fPct(vn)}`);
  barresPM.push(g);
}

// ======================= Commandes =======================
for (const [id, cle] of [["#b-indicateur", "indicateur"], ["#b-mesure", "mesure"]])
  d3.selectAll(id + " button").on("click", function () { changer({[cle]: this.dataset.v}); });
d3.selectAll("#b-milieu button").on("click", function () { changer({milieu: this.dataset.v, mesure: "taux"}); });
d3.select("#choix-x").property("value", etat.axeX).on("change", function () { changer({axeX: this.value, brosse: null}); });
d3.select("#effacer-brosse").on("click", () => { gBrosse.call(brosse.move, null); changer({brosse: null}); });

// ======================= Mise à jour : une seule fonction lit l'état et redessine tout =======================
function mettreAJour(structure) {
  if (structure) redessiner();
  surligner();
  comparer();
}

function redessiner() {
  const lib = libelles(), enTaux = etat.mesure === "taux";
  const t = d3.transition().duration(700);   // sur la racine : toutes les vues bougent ensemble
  const palette = etat.indicateur === "occupation" ? d3.schemeBlues[5] : d3.schemeOranges[5];
  const cl = classer(wilayas.map(taux), "jenks", 5, palette);   // même échelle pour la carte, les cercles et les barres
  const couleur = w => taux(w) == null ? "url(#hachures)" : cl.echelle(taux(w));

  // Boutons et titres
  for (const [id, v] of [["#b-indicateur", etat.indicateur], ["#b-mesure", etat.mesure], ["#b-milieu", etat.milieu]])
    d3.selectAll(id + " button").attr("aria-pressed", function () { return this.dataset.v === v; });
  d3.selectAll("#b-milieu button").property("disabled", etat.indicateur === "occupation");
  d3.select("#titre-carte").text(lib.titre);
  d3.select("#st-carte").text(lib.st);
  d3.select("#titre-barres").text("Classement des wilayas");
  d3.select("#st-barres").text(enTaux ? "Trié du plus fort au plus faible ; trait = valeur nationale (ligne « Total » du fichier)."
                                      : `Trié du plus grand au plus petit nombre. Total du pays : ${fEntier(effectif(national))}.`);

  // Carte : aplats en mode taux, cercles proportionnels (scaleSqrt) en mode effectifs
  for (const s of [formes, formesNK]) s.transition(t).attr("fill", d => enTaux ? couleur(d) : "#eceef1")
    .attr("aria-label", d => `${d.nom} : ${fValeur(valeur(d))}`);
  const r = d3.scaleSqrt().domain([0, d3.max(wilayas, effectif)]).range([0, 34]);
  gCercles.selectAll("circle").data(enTaux ? [] : [...wilayas].sort((a, b) => effectif(b) - effectif(a)), d => d.pcode)
    .join(
      enter => enter.append("circle").attr("class", "cercle").attr("r", 0)
        .attr("transform", d => `translate(${fond.position(d)})`).call(brancher, false),
      update => update,
      exit => exit.transition(t).attr("r", 0).remove())
    .order()
    .transition(t).attr("r", d => r(effectif(d))).attr("fill", couleur);
  etiqCarton.select(".val-carton").text(d => fValeur(valeur(d)));

  // Légende (elle change avec la bascule et le filtre)
  const absent = wilayas.some(w => taux(w) == null) ? "sans objet : pas de milieu rural (Nouakchott)" : null;
  legendeClasses("#legende", cl, {titre: `Couleur : ${lib.court.toLowerCase()} (%), classes de Jenks ; (n) = nombre de wilayas`, absent});
  if (!enTaux) {
    const leg = d3.select("#legende").append("span").attr("class", "cle");
    const refs = etat.indicateur === "occupation" ? [10000, 50000, 130000] : [5000, 30000, 75000];
    const rm = r(refs[2]), bas = 2 * rm + 8;          // cercles emboîtés posés sur la même ligne de base
    const s = leg.append("svg").attr("width", 2 * rm + 64).attr("height", bas + 4).style("width", (2 * rm + 64) + "px");
    s.selectAll("circle").data(refs).join("circle").attr("cx", rm + 2).attr("cy", v => bas - r(v))
      .attr("r", r).attr("fill", "none").attr("stroke", "#5b6372");
    s.selectAll("line").data(refs).join("line").attr("x1", rm + 2).attr("x2", 2 * rm + 8)
      .attr("y1", v => bas - 2 * r(v)).attr("y2", v => bas - 2 * r(v)).attr("stroke", "#9aa0ab");
    s.selectAll("text").data(refs).join("text").attr("x", 2 * rm + 10).attr("y", v => bas - 2 * r(v)).attr("dy", "0.35em")
      .style("font-size", "11px").text(v => fEntier(v));
    leg.append("span").text(etat.indicateur === "occupation" ? "personnes en emploi" : "chômeurs");
  }

  // Barres. .data(…, d => d.pcode) : la clé est le P-code, donc la barre d'une wilaya reste la même barre.
  //  - entrée : au premier dessin, crée un <g> (rect + nom + valeur) pour chacune des 15 wilayas ;
  //  - mise à jour : à chaque bascule, la même barre change de longueur, de couleur et de rang (transition) ;
  //  - sortie : jamais utilisée ici (toujours 15 wilayas) ; elle retirerait la barre d'une wilaya filtrée.
  const tri = [...wilayas].sort((a, b) => d3.descending(valeur(a) ?? -1, valeur(b) ?? -1));
  yB.domain(tri.map(d => d.pcode));
  xB.domain([0, Math.max(d3.max(wilayas, valeur), enTaux ? taux(national) : 0)]).nice();
  gAxeB.transition(t).call(d3.axisBottom(xB).ticks(enTaux ? 5 : 4).tickFormat(enTaux ? d => d + " %" : fEntier));
  gBarres.selectAll("g.barre").data(tri, d => d.pcode)
    .join(enter => {
      const g = enter.append("g").attr("class", "barre").attr("transform", d => `translate(0,${yB(d.pcode)})`).call(brancher, true);
      g.append("rect").attr("x", xB(0)).attr("width", 0).attr("height", yB.bandwidth()).attr("rx", 2);
      g.append("text").attr("class", "nom").attr("x", mb.gauche - 6).attr("y", yB.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end");
      g.append("text").attr("class", "valeur").attr("x", xB(0) + 4).attr("y", yB.bandwidth() / 2).attr("dy", "0.35em");
      return g;
    }, update => update, exit => exit.remove())
    .attr("aria-label", d => `${d.nom} : ${fValeur(valeur(d))}`)
    .call(g => g.transition(t).attr("transform", d => `translate(0,${yB(d.pcode)})`))
    .call(g => g.select("rect").transition(t).attr("width", d => valeur(d) == null ? 0 : xB(valeur(d)) - xB(0)).attr("fill", couleur))
    .call(g => g.select("text.nom").text(d => d.nom + (petitePop(d) ? " ⚠" : "")))
    .call(g => g.select("text.valeur").transition(t).attr("x", d => xB(valeur(d) ?? 0) + 4)
      .text(d => valeur(d) == null ? "sans objet (pas de milieu rural)" : fValeur(valeur(d))));
  const ref = enTaux ? [taux(national)] : [];
  gRef.selectAll("line").data(ref).join("line").attr("class", "ligne-ref").attr("y1", mb.haut - 4).attr("y2", Hb - mb.bas)
    .attr("x1", xB).attr("x2", xB);
  gRef.selectAll("text").data(ref).join("text").attr("class", "ref-texte").attr("y", mb.haut - 9).attr("text-anchor", "middle")
    .attr("x", xB).text(v => `Pays : ${fPct(v)}`);

  // Avertissement petites populations
  const petites = wilayas.filter(petitePop);
  d3.select("#avertissement").html(petites.length && enTaux
    ? `⚠ Taux calculé sur moins de ${fEntier(SEUIL_PETITE_POP)} personnes concernées (seuil que j'ai fixé) : ` +
      petites.map(w => `${w.nom} (${fEntier(popConcernee(w))})`).join(", ") + ". Un écart de quelques points y pèse peu de personnes."
    : "");

  // Nuage : x au choix, y = taux de l'indicateur (ensemble), taille = population de 14-64 ans
  const ax = AXES_X[etat.axeX];
  const vx = wilayas.map(ax.v), vy = wilayas.map(tauxEnsemble);
  xN = (ax.log ? d3.scaleLog() : d3.scaleLinear()).domain(ax.log ? [0.3, 20] : d3.extent(vx)).nice().range([mn.gauche, Ln - mn.droite]);
  yN = d3.scaleLinear().domain(d3.extent(vy)).nice().range([Hn - mn.bas, mn.haut]);
  const axeX = d3.axisBottom(xN).tickFormat(d => f1(d).replace(",0", "") + " %");
  if (ax.log) axeX.tickValues([0.3, 0.5, 1, 2, 5, 10, 20]); else axeX.ticks(6);
  gAxeXN.transition(t).call(axeX);
  gAxeYN.transition(t).call(d3.axisLeft(yN).ticks(6).tickFormat(d => d + " %"));
  titreXN.text(ax.lib);
  titreYN.text(etat.indicateur === "occupation" ? "↑ Taux d'occupation (%)" : "↑ Taux de chômage déclaré (%)");
  points.transition(t).attr("cx", d => xN(ax.v(d))).attr("cy", d => yN(tauxEnsemble(d)));
  gEtiq.selectAll("text").data(wilayas, d => d.pcode).join("text").attr("class", "etiq-point")
    .attr("x", d => xN(ax.v(d)) + rN(d.pop_14_64) + 3).attr("y", d => yN(tauxEnsemble(d))).attr("dy", "0.35em").text(d => d.nom);
  gBrosse.call(brosse.move, null);
  const r2 = pearson(vx, vy);
  d3.select("#titre-nuage").text(`${etat.indicateur === "occupation" ? "Emploi" : "Chômage"} et ${ {universite: "diplôme universitaire", aucun: "absence d'études", urbain: "urbanisation"}[etat.axeX] } : 15 wilayas`);
  d3.select("#st-nuage").text(`r de Pearson = ${fr.format(".2f")(r2)} sur 15 moyennes de wilaya (calculé sur les valeurs brutes). ` +
    (Math.abs(r2) < 0.3 ? "Association très faible." : Math.abs(r2) < 0.6 ? "Association modérée, tirée par quelques wilayas." : "Association forte, mais 15 points seulement."));
}

function surligner() {
  const [A, B] = etat.selection;
  const marquer = s => s.classed("survol", d => d.pcode === etat.survol)
    .classed("selA", d => d.pcode === A).classed("selB", d => d.pcode === B)
    .classed("attenue", d => etat.brosse != null && !etat.brosse.has(d.pcode));
  for (const s of [formes, formesNK, gCercles.selectAll("circle"), gBarres.selectAll("g.barre"), points]) marquer(s);
  for (const s of [formes, formesNK]) s.filter(d => d.pcode === etat.survol || etat.selection.includes(d.pcode)).raise();
  points.classed("brosse", d => etat.brosse?.has(d.pcode) ?? false);
  gEtiq.selectAll("text").style("display", d => TOUJOURS_NOMMES.has(d.nom) || d.pcode === etat.survol ||
    etat.selection.includes(d.pcode) || etat.brosse?.has(d.pcode) ? null : "none");
  for (const g of barresPM) {
    g.select("rect").classed("surligne", d => d.pcode === etat.survol || etat.selection.includes(d.pcode));
    g.classed("attenue", d => etat.brosse != null && !etat.brosse.has(d.pcode));
  }
}

// Tableau de comparaison de deux wilayas (taux et effectifs côte à côte, avec la valeur nationale)
const LIGNES_COMP = [
  ["Taux d'occupation, 14-64 ans", w => w.taux_occupation_14_64, "pct"],
  ["Taux d'activité, 14-64 ans", w => w.taux_activite_14_64, "pct"],
  ["Taux de chômage déclaré, 14-64 ans", w => w.taux_chomage_14_64, "pct"],
  ["Chômage déclaré, milieu urbain", w => w.taux_chomage_14_64_urbain, "pct"],
  ["Chômage déclaré, milieu rural", w => w.taux_chomage_14_64_rural, "pct"],
  ["Personnes en emploi, 14-64 ans", w => w.occupes_14_64, "n"],
  ["Chômeurs, 14-64 ans", w => w.chomeurs, "n"],
  ["Population de 14-64 ans", w => w.pop_14_64, "n"],
  ["Part de niveau université, 10 ans et +", w => 100 * w.part_universite_10_plus, "pct"]
];
function comparer() {
  const choisies = etat.selection.map(c => parCode.get(c));
  const div = d3.select("#comparaison").html("");
  if (!choisies.length) { div.append("p").attr("class", "note").text("Aucune wilaya sélectionnée."); return; }
  const fmt = (v, type) => v == null ? "sans objet" : type === "pct" ? fPct(v) : fEntier(v);
  const ecart = (a, b, type) => a == null || b == null ? "—" : type === "pct" ? fPts(a - b)
    : (a >= b ? "× " + f1(a / b) : "÷ " + f1(b / a));
  const t = div.append("div").style("overflow-x", "auto").append("table");   // défile sur téléphone
  t.append("thead").append("tr").selectAll("th")
    .data(["", ...choisies.map((w, i) => (i ? "B (tirets) : " : "A : ") + w.nom), ...(choisies.length === 2 ? ["Écart A / B"] : []), "Pays"])
    .join("th").text(d => d);
  t.append("tbody").selectAll("tr").data(LIGNES_COMP).join("tr").selectAll("td")
    .data(([lib, f, type]) => [lib, ...choisies.map(w => fmt(f(w), type)),
      ...(choisies.length === 2 ? [ecart(f(choisies[0]), f(choisies[1]), type)] : []), fmt(f(national), type)])
    .join("td").text(d => d);
}

// ======================= Textes calculés (aucun chiffre tapé à la main) =======================
const tri0 = [...wilayas].sort((a, b) => b.taux_occupation_14_64 - a.taux_occupation_14_64);
const nk = wilayas.filter(w => w.nom.startsWith("Nouakchott"));
const partNK = 100 * d3.sum(nk, w => w.occupes_14_64) / national.occupes_14_64;
const partNKchom = 100 * d3.sum(nk, w => w.chomeurs) / national.chomeurs;
const nord = wilayas.filter(w => ["Inchiri", "Tiris Zemmour"].includes(w.nom));
const get = nom => wilayas.find(w => w.nom === nom);
d3.select("#chiffres").html([
  [fEntier(national.population), "habitants (RGPH 2023)"],
  [fEntier(national.pop_14_64), "personnes de 14 à 64 ans"],
  [fPct(national.taux_occupation_14_64), "d'entre elles en emploi"],
  [fPct(national.taux_chomage_14_64), "de chômage déclaré (chômeurs ÷ actifs)"]
].map(([v, l]) => `<div><b>${v}</b>${l}</div>`).join(""));
d3.select("#texte-observation").html(`En 2023, la part des 14-64 ans en emploi va de <b>${fPct(tri0.at(-1).taux_occupation_14_64)}</b>
  (${tri0.at(-1).nom}) à <b>${fPct(tri0[0].taux_occupation_14_64)}</b> (${tri0[0].nom}). Les quatre premières wilayas sont au nord
  ou sur la côte : ${tri0.slice(0, 4).map(w => w.nom).join(", ")}. Nouakchott Nord (${fPct(get("Nouakchott Nord").taux_occupation_14_64)})
  et Nouakchott Sud (${fPct(get("Nouakchott Sud").taux_occupation_14_64)}) sont sous la valeur nationale
  (${fPct(national.taux_occupation_14_64)}). Survolez une wilaya pour voir sur combien de personnes repose son taux.`);
d3.select("#part-nk").text(fPct(partNK));
const rUnivChom = pearson(wilayas.map(w => w.part_universite_10_plus), wilayas.map(w => w.taux_chomage_14_64));
d3.select("#conclusion").html(`Les taux et les effectifs ne désignent pas les mêmes wilayas. En taux, le nord minier est en tête
  (Inchiri ${fPct(get("Inchiri").taux_occupation_14_64)}, Tiris Zemmour ${fPct(get("Tiris Zemmour").taux_occupation_14_64)}),
  mais ces deux wilayas ne regroupent que ${fPct(100 * d3.sum(nord, w => w.occupes_14_64) / national.occupes_14_64)} des emplois du pays.
  En effectifs, Nouakchott concentre ${fPct(partNK)} des emplois et ${fPct(partNKchom)} des chômeurs déclarés.
  Ma thèse de départ (« Nouakchott offre plus d'emploi que le sud-est ») est donc <b>nuancée</b> : vraie en nombre, fausse en taux pour
  Nouakchott Nord et Sud. Le diplôme ne départage pas les wilayas (r = ${fr.format(".2f")(rUnivChom)} entre part de niveau université et
  chômage). Ces données ne disent pas pourquoi : il faudrait des données individuelles (diplôme, âge, migration, secteur) pour l'expliquer.`);
d3.select("#source").html(`Source : ${SOURCE_RGPH} ; ${SOURCE_LIMITES}. Emploi et chômage <b>déclarés</b> au recensement
  (25/12/2023 – 08/01/2024). Projection Equal Earth. Couleurs : ruptures naturelles de Jenks, 5 classes, recalculées pour chaque indicateur.
  Avertissement si la population concernée est inférieure à ${fEntier(SEUIL_PETITE_POP)} personnes. Réalisation : ${AUTEUR}, ${DATE}.`);

mettreAJour(true);
d3.select("#etat").remove();
