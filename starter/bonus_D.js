// Bonus D : qualité des données. On montre les problèmes, on ne les « corrige » pas en silence.
import {AUTEUR, DATE, SOURCE_LIMITES, fEntier, f1, fPct, charger, versMap, joindre, verifierJointure,
        classer, creerCarte, formesCarton, legendeClasses} from "./commun.js";

const [lignes, geoBrut, points, brutCodab, codps, eds, table] = await charger([
  "../data/dataset.csv", "../data/geographic_data.geojson", "../data/etablissements_enseignement_osm.geojson",
  "../data/raw/cod-ab/mrt_admin1.geojson", "../data/bonus/population_2022_codps.csv",
  "../data/eds_2019_2021_regions.csv", "table_correspondance.csv"]);
const geo = rembobinerPourD3(geoBrut);
const wilayas = joindre(geo, lignes, versMap(table));
if (!verifierJointure(wilayas)) throw new Error("Jointure incomplète");
const national = lignes.find(d => d.wilaya === "Total");

// ======================= Palier 1 : points hors wilaya =======================
{
  // Limites NON simplifiées (data/raw) : on vérifie si le point est vraiment hors du pays
  const brut = d3.geoArea(brutCodab.features[0]) > 2 * Math.PI ? rembobinerPourD3(brutCodab) : brutCodab;
  const hors = points.features.filter(p => !geo.features.some(f => d3.geoContains(f, p.geometry.coordinates)));
  for (const p of hors) {
    const [lon, lat] = p.geometry.coordinates;
    const f = brut.features.find(f => d3.geoContains(f, [lon, lat]));
    p.cause = f ? `dans le pays (${f.properties.adm1_name}) selon la limite non simplifiée`
      : lat < 17 ? "au sud de la frontière : Sénégal ou Mali" : "au bord de la côte, à Nouadhibou";
  }
  const parCause = d3.rollups(hors, v => v.length, p => p.cause).sort((a, b) => b[1] - a[1]);
  console.table(hors.map(p => ({osm_id: p.properties.osm_id, nom: p.properties.nom, lon: p.geometry.coordinates[0], lat: p.geometry.coordinates[1], cause: p.cause})));

  const L = 800, H = 640;
  const svg = d3.select("#carte-points").append("svg").attr("viewBox", [0, 0, L, H]).attr("role", "img")
    .attr("aria-label", "Carte des établissements OSM, en orange ceux hors des wilayas");
  const tout = {type: "FeatureCollection", features: [...geo.features, ...hors]};   // cadrage : pays + points hors
  const projection = d3.geoEqualEarth().fitExtent([[10, 10], [L - 10, H - 10]], tout);
  const chemin = d3.geoPath(projection);
  svg.append("g").selectAll("path").data(geo.features).join("path").attr("d", chemin).attr("fill", "#f1f2f4").attr("stroke", "#b7bcc6");
  const dedans = points.features.filter(p => !hors.includes(p));
  svg.append("g").selectAll("circle").data(dedans).join("circle").attr("class", "pt-dans").attr("r", 1.8)
    .attr("transform", p => `translate(${projection(p.geometry.coordinates)})`);
  svg.append("g").selectAll("circle").data(hors).join("circle").attr("class", "pt-hors").attr("r", 3.6)
    .attr("transform", p => `translate(${projection(p.geometry.coordinates)})`)
    .append("title").text(p => `${p.properties.nom || "(sans nom)"} : ${p.geometry.coordinates.map(v => v.toFixed(3)).join(", ")} ; ${p.cause}`);
  const leg = svg.append("g").attr("class", "annotation").attr("transform", `translate(${L - 250},${H - 70})`);
  leg.append("circle").attr("class", "pt-dans").attr("r", 3).attr("cx", 6).attr("cy", 0);
  leg.append("text").attr("x", 16).attr("y", 4).text(`${dedans.length} points dans une wilaya`);
  leg.append("circle").attr("class", "pt-hors").attr("r", 4).attr("cx", 6).attr("cy", 22);
  leg.append("text").attr("x", 16).attr("y", 26).text(`${hors.length} points hors de toute wilaya`);

  const exemples = hors.filter(p => /^[A-Z]/.test(p.properties.nom ?? "") && !p.properties.nom.includes("@") && p.geometry.coordinates[1] < 17)
    .slice(0, 3).map(p => `« ${p.properties.nom} »`).join(", ");
  d3.select("#texte-points").html(`<p><b>${hors.length} points sur ${points.features.length}</b> ne tombent dans aucune wilaya
    (${dedans.length} + ${hors.length} = ${points.features.length}). En les testant sur les limites <b>non simplifiées</b>
    (data/raw/cod-ab) :</p><ul>${parCause.map(([c, n]) => `<li>${n} point(s) ${c} ;</li>`).join("")}</ul>
    <p>D'où ils viennent : (1) l'export HOT est découpé sur une zone plus large que le pays, il contient donc des écoles
    de l'autre côté du fleuve Sénégal et de la frontière malienne (exemples : ${exemples}) ; (2) la simplification des limites
    (tolérance 0,01°, environ 1 km) déplace un peu la frontière du fleuve, un point de Mauritanie sort ainsi du Gorgol ;
    (3) deux points de Nouadhibou sont au bord du trait de côte (dont l'École nationale d'enseignement maritime), là où la côte
    de COD-AB et la position OSM ne coïncident pas exactement. Je ne les supprime pas : je les compte et je l'écris.</p>`);
}

// ======================= Palier 2 : P-code ou nom ? =======================
{
  // Même unité, autre écriture (vérifié à la main) : sert à juger si une jointure est JUSTE
  const memeUnite = {"Dakhlet-Nouadhibou": "Dakhlet Nouadhibou", "Guidimakha": "Guidimagha", "Hodh El Chargi": "Hodh Chargui",
                     "Tris-Zemmour": "Tiris Zemmour"};
  const juste = (nomPS, nomGeo) => nomPS === "Nouakchott" ? nomGeo.startsWith("Nouakchott") : (memeUnite[nomPS] ?? nomPS) === nomGeo;
  const parCode = d3.index(codps, d => d.ADM1_PCODE), parNom = d3.index(codps, d => d.ADM1_EN);
  const res = wilayas.map(w => {
    const c = parCode.get(w.pcode), n = parNom.get(w.nom);
    return {w, c, n, codeJuste: c ? juste(c.ADM1_EN, w.nom) : null};
  });
  const nCode = res.filter(r => r.c).length, nCodeJuste = res.filter(r => r.codeJuste).length, nNom = res.filter(r => r.n).length;
  d3.select("#texte-codps").html(`<p><b>Par le P-code :</b> ${nCode} polygones sur 15 reçoivent une population, sans aucun message
    d'erreur… et <span class="faux">${nCodeJuste} sur ${nCode} sont justes</span>. Les deux fichiers n'utilisent pas la même
    numérotation : MR01 est le Hodh Chargui dans COD-AB v03, mais l'Adrar dans COD-PS. <b>Par le nom :</b> ${nNom} polygones trouvent
    leur ligne, tous justes ; les ${15 - nNom} autres restent vides à cause de l'orthographe (Hodh El Chargi, Tris-Zemmour, Guidimakha,
    Dakhlet-Nouadhibou) et parce que Nouakchott est <b>une</b> unité dans COD-PS mais <b>trois</b> wilayas sur la carte (1:n).
    La jointure par nom est incomplète mais visible ; la jointure par code est complète mais fausse.</p>`);
  const t = d3.select("#table-codps").append("table");
  t.append("thead").append("tr").selectAll("th").data(["Polygone (COD-AB v03)", "P-code", "Par P-code : unité trouvée", "Population 2022", "Juste ?", "Par nom : population 2022"])
    .join("th").text(d => d);
  t.append("tbody").selectAll("tr").data(res).join("tr").html(r => `<td>${r.w.nom}</td><td>${r.w.pcode}</td>
    <td>${r.c ? r.c.ADM1_EN : "—"}</td><td>${r.c ? fEntier(r.c.T_TL) : "—"}</td>
    <td class="${r.c ? (r.codeJuste ? "ok" : "faux") : ""}">${r.c ? (r.codeJuste ? "oui" : "non") : "—"}</td>
    <td>${r.n ? fEntier(r.n.T_TL) : "vide"}</td>`);

  // Comparaison 2022 (projection) / 2023 (recensement), unités alignées à la main ; Nouakchott = somme des 3 wilayas
  const comp = codps.map(d => {
    const geoNom = memeUnite[d.ADM1_EN] ?? d.ADM1_EN;
    const p23 = d.ADM1_EN === "Nouakchott" ? d3.sum(wilayas.filter(w => w.nom.startsWith("Nouakchott")), w => w.population)
                                           : wilayas.find(w => w.nom === geoNom).population;
    return {unite: d.ADM1_EN, p22: d.T_TL, p23, ecart: 100 * (p23 - d.T_TL) / d.T_TL};
  }).sort((a, b) => b.ecart - a.ecart);
  const t2 = d3.select("#table-pop").append("table");
  t2.append("thead").append("tr").selectAll("th").data(["Unité COD-PS", "2022 (projection)", "2023 (RGPH)", "Écart"]).join("th").text(d => d);
  t2.append("tbody").selectAll("tr").data([...comp, {unite: "Total", p22: d3.sum(codps, d => d.T_TL), p23: national.population,
    ecart: 100 * (national.population - d3.sum(codps, d => d.T_TL)) / d3.sum(codps, d => d.T_TL)}])
    .join("tr").html(r => `<td>${r.unite}</td><td>${fEntier(r.p22)}</td><td>${fEntier(r.p23)}</td><td>${r.ecart > 0 ? "+" : ""}${f1(r.ecart)} %</td>`);
  d3.select("#regle").html(`<b>Ma règle :</b> ne jamais joindre sur un code sans savoir de quelle version il vient (COD-AB v03 a renuméroté
    les wilayas) ; après toute jointure, afficher côte à côte le nom des deux fichiers et compter les lignes justes ; une jointure sans
    erreur n'est pas une jointure juste. Et ne pas utiliser la population 2022 projetée comme dénominateur d'un indicateur d'une autre
    année : pour l'ensemble du pays, le recensement 2023 compte ${f1(100 * (national.population - d3.sum(codps, d => d.T_TL)) / d3.sum(codps, d => d.T_TL))} %
    d'habitants de plus que la projection 2022.`);
}

// ======================= Palier 3 : carte EDS honnête =======================
{
  const FUSION = "Tiris Zemour et Inchiri";
  const versGeo = {"Hodh Echargui": "Hodh Chargui", "Hodh Gharbi": "Hodh El Gharbi"};   // orthographe seulement
  const parRegion = new Map(eds.map(d => [versGeo[d.region_eds] ?? d.region_eds, d]));
  const VAR = "internet_12_mois_femmes_15_49";
  const svg = d3.select("#carte-eds").append("svg").attr("role", "img").attr("aria-label", "Carte de l'usage d'internet par les femmes, EDS");
  const fond = creerCarte(svg, geo);
  const cl = classer(eds.map(d => d[VAR]), "jenks", 5, d3.schemeGreens[5]);
  const seules = wilayas.filter(w => !["Tiris Zemmour", "Inchiri"].includes(w.nom));
  const titre = d => { const e = parRegion.get(d.nom); return `${d.nom} : ${fPct(e[VAR])} (EDS, ${fEntier(e.effectif_non_pondere_femmes)} femmes interrogées)`; };
  fond.gCarte.selectAll("path").data(seules).join("path").attr("class", "wilaya").attr("fill", d => cl.echelle(parRegion.get(d.nom)[VAR]))
    .attr("d", d => fond.chemin(d.feature)).append("title").text(titre);
  fond.gCarton.selectAll("path").data(formesCarton(wilayas)).join("path").attr("class", "wilaya")
    .attr("fill", d => cl.echelle(parRegion.get(d.nom)[VAR])).attr("d", d => fond.cheminCarton(d.feature)).append("title").text(titre);
  // La région fusionnée : UNE forme (les deux polygones réunis en un MultiPolygon), sans trait entre les deux wilayas
  const polys = g => g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  const morceaux = geo.features.filter(f => ["Tiris Zemmour", "Inchiri"].includes(f.properties.adm1_name));
  const fusion = {type: "Feature", properties: {}, geometry: {type: "MultiPolygon", coordinates: morceaux.flatMap(f => polys(f.geometry))}};
  const ef = eds.find(d => d.region_eds === FUSION);
  fond.gCarte.append("path").attr("d", fond.chemin(fusion)).attr("fill", cl.echelle(ef[VAR])).attr("stroke", "#1d2433")
    .attr("stroke-width", 1.4).attr("stroke-dasharray", "6 3")
    .append("title").text(`Région d'enquête « ${FUSION} » : ${fPct(ef[VAR])} (${fEntier(ef.effectif_non_pondere_femmes)} femmes interrogées). Pas de valeur séparée par wilaya.`);
  // Étiquettes : valeur et nombre de femmes interrogées
  const g = fond.gNoms;
  for (const w of seules) {
    const e = parRegion.get(w.nom); if (w.nom.startsWith("Nouakchott")) continue;
    const [x, y] = fond.chemin.centroid(w.feature);
    g.append("text").attr("class", "nom-wilaya").attr("transform", `translate(${x},${y})`)
      .call(t => t.append("tspan").attr("x", 0).text(fPct(e[VAR])))
      .call(t => t.append("tspan").attr("x", 0).attr("dy", "1.1em").style("font-size", "10px").text(`n = ${fEntier(e.effectif_non_pondere_femmes)}`));
  }
  const [cx, cy] = fond.chemin.centroid(morceaux.find(f => f.properties.adm1_name === "Tiris Zemmour"));
  g.append("text").attr("class", "nom-wilaya").attr("transform", `translate(${cx},${cy})`)
    .call(t => t.append("tspan").attr("x", 0).style("font-weight", 700).text("Tiris Zemmour + Inchiri"))
    .call(t => t.append("tspan").attr("x", 0).attr("dy", "1.2em").text("une seule région d'enquête"))
    .call(t => t.append("tspan").attr("x", 0).attr("dy", "1.2em").text(`${fPct(ef[VAR])}, n = ${fEntier(ef.effectif_non_pondere_femmes)} femmes`));
  fond.gCartonNoms.selectAll("text").data(formesCarton(wilayas)).join("text").attr("class", "nom-wilaya").style("text-anchor", "start")
    .attr("transform", d => `translate(${fond.etiquetteCarton(d)})`)
    .call(t => t.append("tspan").attr("x", 0).text(d => d.nom.replace("Nouakchott ", "")))
    .call(t => t.append("tspan").attr("x", 0).attr("dy", "1.1em").text(d => `${fPct(parRegion.get(d.nom)[VAR])}, n = ${parRegion.get(d.nom).effectif_non_pondere_femmes}`));
  legendeClasses("#legende-eds", cl, {titre: "Femmes de 15-49 ans ayant utilisé internet (12 derniers mois), %, classes de Jenks ; (n) = nombre de régions d'enquête"});
  d3.select("#legende-eds").append("span").attr("class", "cle")
    .html(`<i style="border:1.5px dashed #1d2433"></i>contour en tirets = région d'enquête fusionnée (2 wilayas, 1 valeur)`);
  const t = d3.select("#table-eds").append("table");
  t.append("thead").append("tr").selectAll("th").data(["Région EDS", "Wilaya(s) de la carte", "Internet, femmes 15-49", "Femmes interrogées"]).join("th").text(d => d);
  t.append("tbody").selectAll("tr").data([...eds].sort((a, b) => a.effectif_non_pondere_femmes - b.effectif_non_pondere_femmes)).join("tr")
    .html(d => `<td>${d.region_eds}</td><td>${d.region_eds === FUSION ? "Tiris Zemmour et Inchiri" : versGeo[d.region_eds] ?? d.region_eds}</td>
      <td>${fPct(d[VAR])}</td><td>${fEntier(d.effectif_non_pondere_femmes)}</td>`);
  d3.select("#table-eds").append("p").attr("class", "note").text("Trié par nombre de femmes interrogées : les plus petits échantillons " +
    "(quelques centaines de personnes) ont les plus grandes marges d'erreur, que l'API ne fournit pas. Aucune valeur n'est attribuée " +
    "séparément à Tiris Zemmour ou à l'Inchiri.");
}

d3.select("#source").html(`Sources : © contributeurs OpenStreetMap (ODbL), export HOT via HDX ; ${SOURCE_LIMITES} ; HDX COD-PS 2022 (UNFPA) ;
  EDS 2019-2021, API DHS Program ; ANSADE, RGPH 2023. Réalisation : ${AUTEUR}, ${DATE}.`);
d3.select("#etat").remove();
