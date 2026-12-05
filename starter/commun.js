// commun.js : ce que toutes mes pages partagent (chargement, jointure, formats, classes, fond de carte).
// Les bibliothèques de lib/ (d3, jenks.js, geo_utils.js) sont chargées avant, dans le HTML.

export const AUTEUR = "Bechir Mady";
export const DATE = "5 décembre 2026";
export const SOURCE_RGPH = "ANSADE, RGPH 2023, indicateurs par wilaya (data/dataset.csv)";
export const SOURCE_LIMITES = "limites COD-AB v03, ANSADE / OCHA (2024)";

// ---------- Nombres en français ----------
export const fr = d3.formatLocale({decimal: ",", thousands: " ", grouping: [3], currency: ["", " €"]});
export const fEntier = fr.format(",.0f");                       // 4 927 532
export const f1 = fr.format(",.1f");                            // 26,4 ; 1 835,6
export const fPct = v => v == null ? "n.d." : f1(v) + " %"; // 26,4 %
export const fPts = v => (v > 0 ? "+" : v < 0 ? "−" : "") + f1(Math.abs(v)) + " pt";

// ---------- Chargement ----------
// Charge une liste de fichiers ; en cas d'échec, affiche un message clair dans #erreur.
export async function charger(urls) {
  try {
    return await Promise.all(urls.map(u => u.endsWith(".csv") ? d3.csv(u, d3.autoType) : d3.json(u)));
  } catch (err) {
    const boite = document.getElementById("erreur");
    boite.style.display = "block";
    const etat = document.getElementById("etat");
    if (etat) etat.style.display = "none";
    boite.textContent = "Données introuvables : ouvrez la page avec un serveur local (python -m http.server 8000 " +
      "à la racine du TP), puis http://localhost:8000/starter/… Détail : " + err.message;
    throw err;
  }
}

// ---------- Jointure attributaire (tâche 1.2) ----------
// La table de correspondance (nom_source -> nom_geo) devient un Map.
export const versMap = table => new Map(table.map(l => [l.nom_source, l.nom_geo]));

// Diagnostic : clés sans partenaire, dans les deux sens.
export function diagnostiquer(lignes, cle, features, corr = new Map()) {
  const nomsGeo = new Set(features.map(f => f.properties.adm1_name));
  const nomsTab = new Set(lignes.map(d => corr.get(d[cle]) ?? d[cle]));
  return {
    sansPolygone: [...nomsTab].filter(n => !nomsGeo.has(n)),
    sansDonnee: [...nomsGeo].filter(n => !nomsTab.has(n))
  };
}

// Jointure À GAUCHE : on part des 15 polygones, chacun reçoit sa ligne du recensement (ou rien).
// La ligne « Total » n'est pas une wilaya : elle ne trouve pas de polygone, je la garde à part
// comme valeur nationale de référence.
export function joindre(geo, lignes, corr) {
  const parNom = d3.group(lignes, d => corr.get(d.wilaya) ?? d.wilaya);
  const doublons = [...parNom].filter(([, v]) => v.length > 1).map(([k]) => k);
  if (doublons.length) throw new Error("Clé en double dans dataset.csv : " + doublons.join(", "));

  const totOccupes = d3.sum(lignes.filter(d => d.wilaya !== "Total"), d => d.occupes_14_64);
  return geo.features.map(f => {
    const ligne = parNom.get(f.properties.adm1_name)?.[0];  // undefined si pas de partenaire
    const w = {...ligne, pcode: f.properties.adm1_pcode, nom: f.properties.adm1_name,
               aire: f.properties.area_sqkm, feature: f, aDesDonnees: ligne !== undefined};
    if (w.aDesDonnees) {
      // Tâche 1.4 : les quatre mesures (nombre, part, taux, densité)
      w.chomeurs = w.actifs_14_64 - w.occupes_14_64;               // nombre absolu
      w.part_emplois = 100 * w.occupes_14_64 / totOccupes;         // part des emplois du pays (%)
      w.emplois_pour_1000 = 1000 * w.occupes_14_64 / w.pop_14_64;  // taux (pour 1 000 personnes de 14-64 ans)
      w.densite = w.population / w.aire;                           // hab./km²
      w.chomage_recalcule = 100 * w.chomeurs / w.actifs_14_64;     // contrôle
    }
    return w;
  });
}

// Les trois contrôles demandés : 15 objets, aucun sans donnée, aucune clé en double.
// S'il manque une donnée, on le dit dans la console ET dans la page (on ne dessine pas en silence).
export function verifierJointure(wilayas) {
  const sansDonnee = wilayas.filter(w => !w.aDesDonnees).map(w => w.nom);
  const pcodes = new Set(wilayas.map(w => w.pcode));
  console.log(`Contrôle 1 : ${wilayas.length} objets joints (attendu : 15)`);
  console.log(`Contrôle 2 : ${sansDonnee.length} wilaya(s) sans donnée`, sansDonnee);
  console.log(`Contrôle 3 : ${wilayas.length - pcodes.size} clé(s) en double`);
  if (wilayas.length !== 15 || sansDonnee.length || pcodes.size !== wilayas.length) {
    const boite = document.getElementById("erreur");
    boite.style.display = "block";
    boite.textContent = "Jointure incomplète : " + (sansDonnee.join(", ") || "nombre d'objets ≠ 15") +
      ". Vérifiez starter/table_correspondance.csv.";
    return false;
  }
  return true;
}

// ---------- Classification (tâche 1.5) ----------
export const METHODES = {
  jenks: "ruptures naturelles (Jenks)",
  quantiles: "quantiles (même nombre de wilayas par classe)",
  egaux: "intervalles égaux"
};

// Renvoie l'échelle de couleur et, pour la légende, les classes (couleur, intervalle, valeurs observées).
export function classer(valeurs, methode, k, couleurs) {
  const v = valeurs.filter(x => x != null);
  let echelle;
  if (methode === "jenks") echelle = d3.scaleThreshold().domain(seuilsJenks(v, k)).range(couleurs);
  else if (methode === "quantiles") echelle = d3.scaleQuantile().domain(v).range(couleurs);
  else echelle = d3.scaleQuantize().domain(d3.extent(v)).range(couleurs);
  const seuils = methode === "jenks" ? echelle.domain()
    : methode === "quantiles" ? echelle.quantiles() : echelle.thresholds();
  const classes = couleurs.map(c => {
    const dedans = v.filter(x => echelle(x) === c);
    const [a, b] = echelle.invertExtent(c);
    return {couleur: c, n: dedans.length, min: d3.min(dedans), max: d3.max(dedans), a, b};
  });
  return {echelle, seuils, classes, methode};
}

// ---------- Motif hachuré pour « donnée absente / sans objet » (pas un gris pâle qu'on lirait comme une petite valeur) ----------
export function ajouterHachures(svg, id = "hachures") {
  const p = svg.append("defs").append("pattern").attr("id", id).attr("patternUnits", "userSpaceOnUse")
    .attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)");
  p.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff");
  p.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", "#8a909c").attr("stroke-width", 2);
  return `url(#${id})`;
}

// ---------- Fond de carte : Equal Earth + carton de Nouakchott ----------
// Nouakchott (3 wilayas, moins de 700 km² chacune) est invisible à l'échelle du pays : je l'agrandis
// dans un carton en bas à gauche, dans l'océan, juste à côté de sa vraie position.
export function creerCarte(svg, geo, {L = 800, H = 700} = {}) {
  svg.attr("viewBox", [0, 0, L, H]);
  const projection = d3.geoEqualEarth().fitExtent([[10, 10], [L - 10, H - 10]], geo);
  const chemin = d3.geoPath(projection);

  const nk = {type: "FeatureCollection", features: geo.features.filter(f => f.properties.adm1_name.startsWith("Nouakchott"))};
  const [[x0, y0], [x1, y1]] = chemin.bounds(nk);
  const cadre = {x: 6, y: y1 + 14, l: x0 - 30, h: H - y1 - 20};
  const projCarton = d3.geoEqualEarth().fitExtent([[cadre.x + 10, cadre.y + 26], [cadre.x + cadre.l * 0.5, cadre.y + cadre.h - 8]], nk);
  const cheminCarton = d3.geoPath(projCarton);

  ajouterHachures(svg);
  // Contour du pays : un trait gris sous les aplats (seul le bord extérieur reste visible)
  svg.append("g").selectAll("path").data(geo.features).join("path")
    .attr("d", chemin).attr("fill", "none").attr("stroke", "#9aa0ab").attr("stroke-width", 2);
  const gCarte = svg.append("g").attr("class", "carte-principale");
  const gNoms = svg.append("g");   // noms au-dessus des formes (une forme surlignée remonte sans les cacher)

  // Repère de Nouakchott sur la carte principale, relié au carton (au-dessus des aplats)
  const gRepere = svg.append("g").attr("class", "repere-carton");
  gRepere.append("rect").attr("x", x0 - 4).attr("y", y0 - 4).attr("width", x1 - x0 + 8).attr("height", y1 - y0 + 8);
  gRepere.append("line").attr("x1", x0 - 4).attr("y1", y1 + 4).attr("x2", cadre.x + cadre.l).attr("y2", cadre.y);

  const gCarton = svg.append("g").attr("class", "carton");
  gCarton.append("rect").attr("class", "cadre-carton").attr("x", cadre.x).attr("y", cadre.y)
    .attr("width", cadre.l).attr("height", cadre.h);
  gCarton.append("text").attr("class", "titre-carton").attr("x", cadre.x + 8).attr("y", cadre.y + 17)
    .text("Nouakchott (agrandi)");
  const gCartonFormes = gCarton.append("g");
  const gCartonNoms = gCarton.append("g");

  // Étiquettes du carton : à droite des formes, à la hauteur de chaque wilaya
  const etiquetteCarton = w => { const [, y] = cheminCarton.centroid(w.feature); return [cadre.x + cadre.l * 0.5 + 8, y]; };
  // Position d'une wilaya pour un symbole : dans le carton pour Nouakchott, sinon au centroïde
  const position = w => w.nom.startsWith("Nouakchott") ? cheminCarton.centroid(w.feature) : chemin.centroid(w.feature);
  return {projection, chemin, projCarton, cheminCarton, gCarte, gNoms, gCarton: gCartonFormes, gCartonNoms, cadre, position, etiquetteCarton, nk, L, H};
}

// Noms des wilayas sur la carte (décalages à la main quand le centroïde tombe mal) et dans le carton.
// Dans le carton, une 2e ligne (classe val-carton) reçoit la valeur affichée.
const DECALAGES = {"Dakhlet Nouadhibou": [12, -4], "Guidimagha": [2, 16], "Gorgol": [6, 2], "Brakna": [0, -4],
                   "Trarza": [-6, 10], "Inchiri": [0, 4], "Hodh El Gharbi": [0, 8]};
export function nommerWilayas(fond, wilayas) {
  fond.gNoms.selectAll("text.nom-wilaya").data(wilayas.filter(w => !w.nom.startsWith("Nouakchott")), d => d.pcode)
    .join("text").attr("class", "nom-wilaya")
    .attr("transform", d => { const [x, y] = fond.chemin.centroid(d.feature), [dx, dy] = DECALAGES[d.nom] ?? [0, 0];
                              return `translate(${x + dx},${y + dy})`; })
    .text(d => d.nom);
  const t = fond.gCartonNoms.selectAll("text.nom-wilaya").data(formesCarton(wilayas), d => d.pcode)
    .join("text").attr("class", "nom-wilaya").style("text-anchor", "start")
    .attr("transform", d => `translate(${fond.etiquetteCarton(d)})`);
  t.append("tspan").attr("x", 0).text(d => d.nom.replace("Nouakchott ", ""));
  t.append("tspan").attr("class", "val-carton").attr("x", 0).attr("dy", "1.15em");
  return t;
}

// Les données de la carte : une forme par wilaya sur la carte principale, plus une copie dans le carton pour Nouakchott.
export const formesCarton = wilayas => wilayas.filter(w => w.nom.startsWith("Nouakchott"));

// ---------- Légende HTML d'une classification ----------
export function legendeClasses(conteneur, cl, {unite = "%", absent = null, titre = ""} = {}) {
  const el = d3.select(conteneur).html("");
  if (titre) el.append("div").attr("class", "titre-leg").text(titre);
  const fmt = x => f1(x);
  el.selectAll("span.cle").data(cl.classes).join("span").attr("class", "cle")
    .html(c => `<i style="background:${c.couleur}"></i>` + (c.n
      ? (c.min === c.max ? fmt(c.min) : `${fmt(c.min)} – ${fmt(c.max)}`) + ` ${unite} <small>(${c.n})</small>`
      : `aucune wilaya <small>(${c.a == null ? "…" : fmt(c.a)} – ${c.b == null ? "…" : fmt(c.b)})</small>`));
  if (absent) el.append("span").attr("class", "cle").html(`<i class="hachure"></i>${absent}`);
  return el;
}
