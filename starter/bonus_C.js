// Bonus C : récit guidé (boutons, palier 2) et défilement avec IntersectionObserver (palier 3).
// Chaque étape change l'état de la carte (indicateur, mesure, wilayas mises en avant) et le texte.
import {AUTEUR, DATE, SOURCE_RGPH, SOURCE_LIMITES, fEntier, fPct, charger, versMap, joindre, verifierJointure,
        classer, creerCarte, formesCarton, nommerWilayas, legendeClasses} from "./commun.js";

const [lignes, geoBrut, table] = await charger(["../data/dataset.csv", "../data/geographic_data.geojson", "table_correspondance.csv"]);
const geo = rembobinerPourD3(geoBrut);
const wilayas = joindre(geo, lignes, versMap(table));
if (!verifierJointure(wilayas)) throw new Error("Jointure incomplète");
const nat = lignes.find(d => d.wilaya === "Total");
const get = nom => wilayas.find(w => w.nom === nom);
const NK = wilayas.filter(w => w.nom.startsWith("Nouakchott")).map(w => w.nom);
const part = noms => fPct(100 * d3.sum(noms, n => get(n).occupes_14_64) / nat.occupes_14_64);

const ETAPES = [
  {indic: "occupation", mesure: "taux", focus: null, titre: "Part des 14-64 ans en emploi, 2023",
   texte: `En 2023, <b>${fPct(nat.taux_occupation_14_64)}</b> des 14-64 ans ont un emploi en Mauritanie, soit
     ${fEntier(nat.occupes_14_64)} personnes. Plus la wilaya est foncée, plus cette part est forte.`},
  {indic: "occupation", mesure: "taux", focus: ["Inchiri", "Tiris Zemmour"], titre: "Part des 14-64 ans en emploi, 2023",
   texte: `En tête, le nord minier : <b>Inchiri ${fPct(get("Inchiri").taux_occupation_14_64)}</b> et
     <b>Tiris Zemmour ${fPct(get("Tiris Zemmour").taux_occupation_14_64)}</b>. Mais ces deux wilayas ne réunissent que
     ${part(["Inchiri", "Tiris Zemmour"])} des emplois du pays.`},
  {indic: "occupation", mesure: "effectifs", focus: NK, titre: "Nombre de personnes en emploi, 2023 (aire du cercle)",
   texte: `En nombre, tout change : les trois wilayas de Nouakchott concentrent <b>${part(NK)}</b> des emplois du pays.
     Nouakchott Sud compte à lui seul ${fEntier(get("Nouakchott Sud").occupes_14_64)} personnes en emploi.`},
  {indic: "chomage", mesure: "taux", focus: NK, titre: "Taux de chômage déclaré des 14-64 ans, 2023",
   texte: `Nouakchott concentre aussi le chômage déclaré : <b>${fPct(get("Nouakchott Sud").taux_chomage_14_64)}</b> à Nouakchott Sud,
     ${fPct(get("Nouakchott Nord").taux_chomage_14_64)} à Nouakchott Nord. Dans tout le pays, il est de ${fPct(nat.taux_chomage_14_64_urbain)}
     en milieu urbain contre ${fPct(nat.taux_chomage_14_64_rural)} en milieu rural. Il s'agit du chômage <i>déclaré</i> au recensement.`},
  {indic: "occupation", mesure: "taux", focus: null, libre: true, titre: "À vous d'explorer",
   texte: `À vous : survolez ou touchez une wilaya pour lire son taux et le nombre de personnes concernées. Changez d'indicateur :
     <span class="navigation"><button type="button" data-indic="occupation">Taux d'occupation</button>
     <button type="button" data-indic="chomage">Taux de chômage</button></span>`}
];

// ---------- La figure ----------
const svg = d3.select("#carte").append("svg").attr("role", "img").attr("aria-label", "Carte des wilayas de Mauritanie");
const fond = creerCarte(svg, geo);
const formes = fond.gCarte.selectAll("path").data(wilayas, d => d.pcode).join("path").attr("class", "wilaya").attr("d", d => fond.chemin(d.feature));
const formesNK = fond.gCarton.selectAll("path").data(formesCarton(wilayas), d => d.pcode).join("path").attr("class", "wilaya").attr("d", d => fond.cheminCarton(d.feature));
const etiq = nommerWilayas(fond, wilayas);
const gCercles = svg.append("g");
const bulle = d3.select("#infobulle");

let courante = -1, indicLibre = "occupation";
function afficher(i) {
  if (i === courante && !ETAPES[i].libre) return;
  courante = i;
  const e = ETAPES[i], indic = e.libre ? indicLibre : e.indic;
  const taux = w => indic === "occupation" ? w.taux_occupation_14_64 : w.taux_chomage_14_64;
  const cl = classer(wilayas.map(taux), "jenks", 5, indic === "occupation" ? d3.schemeBlues[5] : d3.schemeOranges[5]);
  const t = d3.transition().duration(700);
  const enTaux = e.mesure === "taux";
  for (const s of [formes, formesNK]) s.classed("attenue", d => e.focus != null && !e.focus.includes(d.nom))
    .transition(t).attr("fill", d => enTaux ? cl.echelle(taux(d)) : "#eceef1");
  const r = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.occupes_14_64)]).range([0, 34]);
  gCercles.selectAll("circle").data(enTaux ? [] : [...wilayas].sort((a, b) => b.occupes_14_64 - a.occupes_14_64), d => d.pcode)
    .join(en => en.append("circle").attr("class", "cercle").attr("r", 0).attr("fill", "#3f6fa8")
            .attr("transform", d => `translate(${fond.position(d)})`),
          up => up, ex => ex.transition(t).attr("r", 0).remove())
    .transition(t).attr("r", d => r(d.occupes_14_64));
  etiq.select(".val-carton").text(d => enTaux ? fPct(taux(d)) : fEntier(d.occupes_14_64));
  d3.select("#titre-fig").text(e.libre ? (indic === "occupation" ? ETAPES[0].titre : ETAPES[3].titre) : e.titre);
  if (enTaux) legendeClasses("#legende", cl, {titre: "Classes de Jenks, (n) = nombre de wilayas"});
  else d3.select("#legende").html(`<span class="titre-leg">Cercle de Nouakchott Sud = ${fEntier(get("Nouakchott Sud").occupes_14_64)} personnes ;
    aire proportionnelle au nombre (même échelle partout, carton compris).</span>`);
  // La dernière étape rend la main : l'infobulle n'est active qu'à ce moment-là
  for (const s of [formes, formesNK]) s.style("cursor", e.libre ? "pointer" : null)
    .on("pointerenter", e.libre ? (ev, d) => bulle.style("opacity", 1).html(`<b>${d.nom}</b><br>${indic === "occupation"
        ? `Taux d'occupation : ${fPct(d.taux_occupation_14_64)}<br>${fEntier(d.occupes_14_64)} en emploi sur ${fEntier(d.pop_14_64)} de 14-64 ans`
        : `Chômage déclaré : ${fPct(d.taux_chomage_14_64)}<br>${fEntier(d.chomeurs)} chômeurs sur ${fEntier(d.actifs_14_64)} actifs`}`)
        .style("left", ev.pageX + 12 + "px").style("top", ev.pageY + 12 + "px") : null)
    .on("pointerleave", e.libre ? () => bulle.style("opacity", 0) : null);
  d3.selectAll(".etape").classed("active", (d, j) => j === i);
  d3.select("#compteur").text(`Étape ${i + 1} / ${ETAPES.length}`);
  d3.select("#precedent").property("disabled", i === 0);
  d3.select("#suivant").property("disabled", i === ETAPES.length - 1);
}

// ---------- Les étapes de texte ----------
d3.select("#etapes").selectAll("div.etape").data(ETAPES).join("div").attr("class", "etape")
  .append("div").attr("class", "carte-texte").html((e, i) => `<small>Étape ${i + 1}</small><p>${e.texte}</p>`);
d3.selectAll("[data-indic]").on("click", function () { indicLibre = this.dataset.indic; afficher(ETAPES.length - 1); });

// Palier 2 : boutons précédent / suivant (changent l'état et amènent le texte de l'étape à l'écran)
function aller(i) { afficher(i); document.querySelectorAll(".etape")[i].scrollIntoView({behavior: "smooth", block: "center"}); }
d3.select("#precedent").on("click", () => aller(Math.max(0, courante - 1)));
d3.select("#suivant").on("click", () => aller(Math.min(ETAPES.length - 1, courante + 1)));

// Palier 3 : défilement. Une étape devient active quand elle croise une ligne horizontale de l'écran
// (le milieu sur ordinateur ; plus bas sur téléphone, sous la carte qui reste en haut).
const telephone = matchMedia("(max-width: 760px)").matches;
const observateur = new IntersectionObserver(entrees => {
  for (const en of entrees) if (en.isIntersecting) afficher([...document.querySelectorAll(".etape")].indexOf(en.target));
}, {rootMargin: telephone ? "-75% 0px -20% 0px" : "-50% 0px -50% 0px"});
document.querySelectorAll(".etape").forEach(el => observateur.observe(el));

const pageEtape = +new URLSearchParams(location.search).get("etape");   // pour les captures
afficher(pageEtape >= 1 && pageEtape <= ETAPES.length ? pageEtape - 1 : 0);
d3.select("#source").html(`Source : ${SOURCE_RGPH} ; ${SOURCE_LIMITES}. Classes de Jenks. Réalisation : ${AUTEUR}, ${DATE}.`);
d3.select("#etat").remove();
