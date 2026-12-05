// Partie 1 : Ma carte des opportunités.
// Ouvrir avec un serveur local (python -m http.server 8000 à la racine du TP), puis
// http://localhost:8000/starter/partie1.html. Les contrôles sont dans la console (F12).
import {AUTEUR, DATE, SOURCE_RGPH, SOURCE_LIMITES, fEntier, f1, fPct, charger, versMap, diagnostiquer,
        joindre, verifierJointure, METHODES, classer, creerCarte, formesCarton, nommerWilayas, legendeClasses} from "./commun.js";

const [lignes, geoBrut, points, table] = await charger([
  "../data/dataset.csv",
  "../data/geographic_data.geojson",
  "../data/etablissements_enseignement_osm.geojson",
  "table_correspondance.csv"
]);
console.log("Le kit fonctionne :", lignes.length, "lignes,", geoBrut.features.length, "polygones,", points.features.length, "points.");

// ======================= Tâche 1.2 : jointure attributaire =======================
// Ma prédiction (écrite avant de coder) : interne = 11 lignes, à gauche = 15 lignes dont 4 vides.
console.group("Tâche 1.2 : jointure attributaire");
const avant = diagnostiquer(lignes, "wilaya", geoBrut.features);
console.log("Sans table : lignes sans polygone :", avant.sansPolygone);
console.log("Sans table : polygones sans ligne :", avant.sansDonnee);
console.log(`Sans table : interne = ${15 - avant.sansDonnee.length} lignes, à gauche = 15 lignes dont ${avant.sansDonnee.length} vides`);

const corr = versMap(table); // 4 noms convertis (voir table_correspondance.csv)
const apres = diagnostiquer(lignes, "wilaya", geoBrut.features, corr);
console.log("Avec table : lignes sans polygone :", apres.sansPolygone, "(Total = ligne nationale, gardée à part)");
console.log("Avec table : polygones sans ligne :", apres.sansDonnee);

const geo = rembobinerPourD3(geoBrut); // anneaux dans le sens attendu par d3-geo
console.log("Aire max d'une wilaya (stéradians) :", d3.max(geo.features, f => d3.geoArea(f)).toFixed(4),
  "| sans rembobinage :", d3.max(geoBrut.features, f => d3.geoArea(f)).toFixed(2), "(presque 4π : le globe entier)");

const wilayas = joindre(geo, lignes, corr);           // LA jointure (à gauche), voir commun.js
const national = lignes.find(d => d.wilaya === "Total");
console.log(`Avec table : interne = ${wilayas.filter(w => w.aDesDonnees).length} lignes, à gauche = ${wilayas.length} lignes`);
const jointureOk = verifierJointure(wilayas);
console.groupEnd();

// ======================= Tâche 1.3 : jointure spatiale (n:1) =======================
console.group("Tâche 1.3 : jointure spatiale");
const comptes = new Map(wilayas.map(w => [w.nom, {wilaya: w.nom, etablissements: 0, universites: 0}]));
const hors = [];
for (const p of points.features) {
  const f = geo.features.find(f => d3.geoContains(f, p.geometry.coordinates));
  if (!f) { hors.push(p); continue; }               // compté, pas ignoré
  const c = comptes.get(f.properties.adm1_name);
  c.etablissements++;
  if (p.properties.amenity === "university") c.universites++;
}
console.table([...comptes.values()]);
const somme = d3.sum(comptes.values(), c => c.etablissements);
console.log(`Somme des comptes ${somme} + hors wilaya ${hors.length} = ${somme + hors.length} (attendu : 656)`);
console.log("Exemples de points hors wilaya (lon, lat) :", hors.slice(0, 6).map(p => p.geometry.coordinates.join(", ")));
// Essai sans rembobinage : chaque polygone « contient » presque toute la Terre
const faux = points.features.filter(p => d3.geoContains(geoBrut.features[0], p.geometry.coordinates)).length;
console.log(`Sans rembobinerPourD3 : ${faux} points sur 656 seraient « dans » ${geoBrut.features[0].properties.adm1_name}`);
console.groupEnd();

// ======================= Tâche 1.4 : choisir l'indicateur =======================
console.group("Tâche 1.4 : nombre, part, taux, densité");
for (const nom of ["Inchiri", "Nouakchott Sud"]) {
  const w = wilayas.find(d => d.nom === nom);
  console.log(`${nom} : chômeurs = ${fEntier(w.chomeurs)} | part des emplois du pays = ${f1(w.part_emplois)} % | ` +
    `emplois pour 1 000 personnes de 14-64 ans = ${f1(w.emplois_pour_1000)} | densité = ${f1(w.densite)} hab./km² | ` +
    `chômage recalculé = ${f1(w.chomage_recalcule)} % (fichier : ${f1(w.taux_chomage_14_64)} %)`);
}
// Mon choix : taux_occupation_14_64 (occupés ÷ 14-64 ans). Il répond à « où a-t-on le plus de chances
// d'avoir un emploi ? » ; il ne dépend pas de la taille de la wilaya (contrairement au nombre d'emplois)
// et il ne baisse pas quand les gens renoncent à chercher (contrairement au taux de chômage).
console.groupEnd();

// ======================= Tâche 1.5 : classification =======================
const INDIC = "taux_occupation_14_64";
const valeurs = wilayas.map(w => w[INDIC]);
const k = 5, couleurs = d3.schemeBlues[k];
console.group("Tâche 1.5 : seuils des trois méthodes (k = 5)");
const resume = Object.keys(METHODES).map(m => {
  const cl = classer(valeurs, m, k, couleurs);
  return {methode: m, seuils: cl.seuils.map(s => f1(s)).join(" ; "), "wilayas par classe": cl.classes.map(c => c.n).join(" / ")};
});
console.table(resume);
console.groupEnd();

// ======================= Tâche 1.6 : la carte =======================
const svg = d3.select("#carte").append("svg")
  .attr("role", "img")
  .attr("aria-label", "Carte des 15 wilayas de Mauritanie colorées selon la part des 14-64 ans en emploi en 2023");
const fond = creerCarte(svg, geo);

// Une forme par wilaya sur la carte, plus une copie agrandie pour les 3 wilayas de Nouakchott (carton)
const formes = fond.gCarte.selectAll("path").data(wilayas, d => d.pcode).join("path")
  .attr("class", "wilaya").attr("d", d => fond.chemin(d.feature));
const formesNK = fond.gCarton.selectAll("path").data(formesCarton(wilayas), d => d.pcode).join("path")
  .attr("class", "wilaya").attr("d", d => fond.cheminCarton(d.feature));
for (const s of [formes, formesNK]) s.append("title")
  .text(d => `${d.nom} : ${fPct(d[INDIC])} des ${fEntier(d.pop_14_64)} personnes de 14-64 ans ont un emploi`);

// Noms des wilayas ; dans le carton, la valeur (Nouakchott est trop petit pour être lu)
nommerWilayas(fond, wilayas).select(".val-carton").text(d => fPct(d[INDIC]));

// Deux annotations (bonus C, palier 1) : le message se lit sans survol.
// Le texte va dans les zones vides (Sahara occidental en haut à gauche, Mali à droite).
const ann = svg.append("g").attr("class", "annotation");
function annoter(nom, [tx, ty], lignesTexte, ancre = "start") {
  const w = wilayas.find(d => d.nom === nom);
  const [x, y] = fond.chemin.centroid(w.feature);
  const basTexte = ty + 15.6 * (lignesTexte.length - 1) + 6;    // le trait part du bas du bloc de texte
  ann.append("line").attr("x1", x).attr("y1", y - 14).attr("x2", ancre === "start" ? tx + 50 : tx - 50).attr("y2", basTexte);
  ann.append("circle").attr("cx", x).attr("cy", y - 14).attr("r", 2).attr("fill", "#1d2433");
  const t = ann.append("text").attr("y", ty).attr("text-anchor", ancre);
  lignesTexte.forEach((l, i) => t.append("tspan").attr("x", tx).attr("dy", i ? "1.2em" : 0)
    .attr("class", i ? null : "fort").text(l));
}
const inchiri = wilayas.find(d => d.nom === "Inchiri"), adrar = wilayas.find(d => d.nom === "Adrar");
annoter("Inchiri", [18, 250], [`Inchiri : ${fPct(inchiri[INDIC])}, le taux le plus haut,`,
  `mais sur ${fEntier(inchiri.pop_14_64)} personnes`, "de 14-64 ans seulement"]);
annoter("Adrar", [fond.L - 8, 250], [`Adrar : ${fPct(adrar[INDIC])},`, "le taux le plus bas",
  `(${fEntier(adrar.occupes_14_64)} personnes`, "en emploi)"], "end");

// Coloriage selon la méthode choisie (bascule) : la carte de la capture « carte_methode2 » = ?methode=quantiles
function colorier(methode) {
  const cl = classer(valeurs, methode, k, couleurs);
  for (const s of [formes, formesNK]) s.transition().duration(400).attr("fill", d => d[INDIC] == null ? "url(#hachures)" : cl.echelle(d[INDIC]));
  legendeClasses("#legende", cl, {titre: `Part des 14-64 ans en emploi (%) — classes : ${METHODES[methode]} ; (n) = nombre de wilayas`});
  d3.select("#note-seuils").text(`Seuils de la méthode : ${cl.seuils.map(f1).join(" ; ")}. Une valeur égale à un seuil va ` +
    `dans la classe du dessus. Les bornes affichées sont les valeurs min. et max. des wilayas de chaque classe.`);
  d3.selectAll("#methodes button").attr("aria-pressed", function () { return this.dataset.methode === methode; });
}
d3.selectAll("#methodes button").on("click", function () { colorier(this.dataset.methode); });
const methodeUrl = new URLSearchParams(location.search).get("methode");
colorier(METHODES[methodeUrl] ? methodeUrl : "jenks");

d3.select("#source").html(`Source : ${SOURCE_RGPH}, colonne <code>${INDIC}</code> (dénombrement du 25/12/2023 au 08/01/2024) ; ` +
  `${SOURCE_LIMITES}. Emploi <b>déclaré</b> au recensement. Projection Equal Earth (aires égales). ` +
  `Valeur nationale : ligne « Total » du fichier (${fPct(national[INDIC])}). Réalisation : ${AUTEUR}, ${DATE}.`);

if (jointureOk) d3.select("#etat").remove();
