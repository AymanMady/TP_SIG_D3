# TP : Où sont les opportunités ?

Nom : Bechir Mady
Date : 5 décembre 2026
Dépôt GitHub : *(à compléter)*
Site déployé (bonus E) : *(à compléter)*

## Captures

**Carte finale (Jenks, 5 classes)**
![Carte finale](captures/carte.png)

**Autre classification (quantiles, 5 classes)**
![Autre classification](captures/carte_methode2.png)

**Récit, ordinateur (Inchiri et Nouakchott Sud sélectionnés)**
![Récit, ordinateur](captures/recit_ordinateur.png)

**Récit, téléphone (375 px, trois écrans successifs)**
![Récit, téléphone](captures/recit_telephone.png)

**Tâche 2.4 : bascule en effectifs, puis chômage en milieu rural**
![Effectifs](captures/recit_effectifs.png)
![Chômage rural](captures/recit_chomage_rural.png)

## Ce que je remarque dans les données

1. `dataset.csv` a 16 lignes pour 15 wilayas : la première ligne, « Total », est le pays entier. Il ne faut ni la cartographier ni l'additionner aux wilayas.
2. Les unités ne sont pas les mêmes : les taux d'emploi sont en % de 0 à 100 (`taux_chomage_14_64` = 26,43), mais l'analphabétisme, la scolarisation et les parts sont des proportions de 0 à 1 (`taux_analphabetisme_15_plus` = 0,3069).
3. Les noms changent d'un fichier à l'autre : « Guidimakha » (recensement), « Guidimagha » (carte), « Nouakchott-Nord » contre « Nouakchott Nord ». L'EDS écrit « Hodh Echargui » et réunit « Tiris Zemour et Inchiri » en une seule région.
4. Des cases sont vides : `population_rurale` et `taux_chomage_14_64_rural` pour les trois Nouakchott (100 % urbains). Ce n'est pas zéro, c'est « sans objet ».
5. Inchiri (37 % de femmes) et Tiris Zemmour (41 %) ont une population très masculine, ce qui est inhabituel (52 % de femmes dans le pays).

## Thèse initiale

**Thèse :** En 2023, la part des 14-64 ans en emploi (`taux_occupation_14_64`, `dataset.csv`) est plus forte dans les trois wilayas de Nouakchott que dans les wilayas rurales du sud-est (Hodh Chargui, Hodh El Gharbi, Assaba, Guidimagha).

**Ce qui me donnerait tort :** une carte où au moins une wilaya de Nouakchott a un taux égal ou plus faible qu'une des quatre wilayas du sud-est.

Je l'écris avant la carte pour ne pas choisir ensuite l'indicateur ou les classes qui me donnent raison (biais de confirmation).

## Jointures (prédictions, diagnostic, validation)

**Prédiction (avant le code).** Jointure interne : 11 lignes. Jointure à gauche (15 polygones) : 15 lignes, dont 4 vides. La prédiction était juste.

**Diagnostic (console, partie 1).**
- Lignes sans polygone (5) : Guidimakha, Nouakchott-Nord, Nouakchott-Ouest, Nouakchott-Sud, Total.
- Polygones sans ligne (4) : Guidimagha, Nouakchott Nord, Nouakchott Ouest, Nouakchott Sud.

**Correction.** `starter/table_correspondance.csv` convertit 4 noms : Guidimakha → Guidimagha (orthographe : k au lieu de g) et les trois Nouakchott (ponctuation : tiret au lieu d'espace). La ligne Total n'est pas une wilaya : je l'exclus de la jointure et je la garde à part comme valeur nationale (trait de référence, comparaisons).

**Jointure.** Jointure à gauche dans `starter/commun.js`, fonction `joindre()` : je pars des 15 polygones et chacun reçoit sa ligne. La fonction refuse les clés en double.

**Validation.** La console affiche : 15 objets joints, 0 wilaya sans donnée, 0 clé en double. L'audit `python tools/audit_join.py --table-de-correspondance starter/table_correspondance.csv` donne interne = 15 et gauche = 15. Il ne signale plus que « Total ». Si une wilaya restait sans donnée, `verifierJointure()` afficherait un message rouge dans la page (je l'ai testé).

**« D3 ne nettoie rien ».** Sans diagnostic, la jointure interne aurait effacé Guidimagha et les trois Nouakchott, soit 36,7 % de la population, sans aucune erreur. Avec une jointure à gauche sans table, ces 4 formes auraient été noires (attribut `fill` vide) ou exclues des calculs, toujours sans message.

**Jointure spatiale (tâche 1.3)**, `d3.geoContains` après `rembobinerPourD3` :

| Wilaya | Établissements | Universités |
|---|---:|---:|
| Adrar | 24 | 0 |
| Assaba | 41 | 0 |
| Brakna | 32 | 0 |
| Dakhlet Nouadhibou | 12 | 0 |
| Gorgol | 20 | 0 |
| Guidimagha | 30 | 0 |
| Hodh Chargui | 21 | 1 |
| Hodh El Gharbi | 14 | 0 |
| Inchiri | 2 | 0 |
| Nouakchott Nord | 98 | 0 |
| Nouakchott Ouest | 115 | 14 |
| Nouakchott Sud | 141 | 4 |
| Tagant | 15 | 0 |
| Tiris Zemmour | 10 | 0 |
| Trarza | 14 | 1 |
| **Hors wilaya** | **67** | |

589 + 67 = 656 : la somme est conservée, et les comptes sont identiques à ceux de l'audit. Les points hors wilaya sont surtout au sud du fleuve Sénégal (ex. −13,254 ; 15,652, « Ecole elementaire de Gourel Serigne »), donc au Sénégal ou au Mali (voir bonus D). **Sans rembobinage**, 632 points sur 656 sont « dans » l'Adrar : le polygone inversé entoure tout le globe sauf l'Adrar (656 − 24 points de l'Adrar = 632). C'est absurde.

**Interpréter.** Cette carte mesure surtout l'activité des cartographes bénévoles : 354 points sur 589 (60 %) sont à Nouakchott, et Nouadhibou, deuxième ville du pays, n'en a que 12. Pour trancher, il faudrait la liste officielle des écoles (carte scolaire du ministère) ou une vérification sur le terrain.

## Indicateur choisi

Calculs dans la console (tâche 1.4) :

| Mesure | Dénominateur | Inchiri | Nouakchott Sud |
|---|---|---:|---:|
| Chômeurs (actifs − occupés) | aucun (nombre) | 2 593 | 77 419 |
| Part des emplois du pays | occupés du pays (1 015 841) | 1,2 % | 13,6 % |
| Emplois pour 1 000 personnes de 14-64 ans | population de 14-64 ans | 568,6 | 346,9 |
| Densité | superficie (`area_sqkm`) | 0,9 hab./km² | 1 835,6 hab./km² |
| Chômage recalculé / fichier | actifs | 18,1 / 18,12 % | 36,0 / 35,99 % |

**Mon choix : `taux_occupation_14_64`** (occupés ÷ 14-64 ans). Il répond à « où a-t-on le plus de chances d'avoir un emploi ? ». Il ne dépend pas de la taille de la wilaya, contrairement au nombre d'emplois. Et il ne baisse pas quand les gens arrêtent de chercher, contrairement au taux de chômage (voir Q11).

**Deux phrases vraies qui semblent se contredire.** « Nouakchott Sud compte 11,8 fois plus de personnes en emploi que l'Inchiri (137 683 contre 11 715). » « En Inchiri, une personne de 14-64 ans a plus souvent un emploi qu'à Nouakchott Sud (56,9 % contre 34,7 %). » Il n'y a pas de contradiction : les dénominateurs sont très différents (20 603 contre 396 872 personnes de 14-64 ans).

## Classification

Seuils pour `taux_occupation_14_64`, 5 classes (console, tâche 1.5) :

| Méthode | Seuils | Wilayas par classe |
|---|---|---|
| Jenks | 32,1 ; 36,9 ; 43,9 ; 56,9 | 1 / 6 / 4 / 3 / 1 |
| Quantiles | 33,2 ; 34,5 ; 37,2 ; 43,9 | 3 / 3 / 3 / 3 / 3 |
| Intervalles égaux | 34,2 ; 39,9 ; 45,5 ; 51,2 | 6 / 5 / 2 / 1 / 1 |

**Mon choix : Jenks, 5 classes.** Les seuils tombent dans les vrais « trous » des valeurs (34,7 → 36,9 ; 37,7 → 43,9 ; 47,6 → 56,9). L'Adrar et l'Inchiri, extrêmes, sont seuls dans leur classe. Les quantiles, eux, trompent le lecteur. **L'Assaba** (37,7 %) est avec les deux Hodh en Jenks, mais avec Dakhlet Nouadhibou (43,9 %) en quantiles, à 6 points d'écart. À l'inverse, les quantiles séparent Guidimagha (37,19 %) et Hodh Chargui (37,27 %), à 0,08 point. Cinq classes restent lisibles et distinguables dans la palette Blues.

Contrôles : chaque wilaya a une seule couleur et aucune classe n'est vide. Une valeur égale à un seuil va dans la classe du dessus (`scaleThreshold`). La légende affiche le minimum et le maximum observés de chaque classe et rappelle les seuils.

**Le « seuil du ministre ».** Un ministre choisirait un seuil à 30 % : seul l'Adrar serait « en difficulté ». Un journaliste critique le mettrait à la valeur nationale (36,2 %) : 7 wilayas sont en dessous, dont Nouakchott Nord et Sud. Pour que le lecteur juge, j'écris la méthode, les seuils et la valeur nationale sous la légende.

## Choix de mise en page

- **Titre-message** : « En 2023, on a plus souvent un emploi dans le nord minier qu'à Nouakchott ». Il reste vrai avec les trois classifications, car il s'appuie sur les valeurs (56,9 % et 47,6 % contre 44,2 % au plus pour Nouakchott), pas sur les classes.
- **Sous-titre** : indicateur, définition (occupés ÷ 14-64 ans), unité, année, valeur nationale 36,2 %.
- **Projection Equal Earth** (aires égales). Je n'utilise pas Mercator (CM 4), qui grossirait le nord (Tiris Zemmour) et donc ses aplats.
- **Palette** : Blues de ColorBrewer, une seule teinte, du clair au foncé (plus foncé = plus d'emploi). Elle reste lisible en niveaux de gris et pour un lecteur daltonien.
- **Hiérarchie** : limites blanches fines, contour gris du pays, noms des wilayas discrets.
- **Nouakchott lisible** : carton agrandi en bas à gauche, dans l'océan, à côté de sa vraie position, avec un repère et les valeurs.
- **Deux annotations chiffrées** (Inchiri, Adrar) : le message se lit sans survol.
- **Source, auteur et date** sous la carte (fichier, colonne, dates du recensement).
- **Pas d'échelle ni de flèche du nord** : c'est une carte du pays entier, le nord est en haut, et les distances ne servent pas à lire un taux. Avec Equal Earth, l'échelle varie selon la direction, donc une barre serait approximative.

## Interprétation (Observation, Comparaison, Interprétation, Hypothèse, Preuve, Limite)

- **Observation** : en 2023, le taux d'occupation des 14-64 ans est de 56,9 % en Inchiri et de 47,6 % au Tiris Zemmour, contre 33,4 % à Nouakchott Nord et 28,6 % en Adrar.
- **Comparaison** : l'Inchiri est à 20,6 points au-dessus de la valeur nationale (36,2 %), l'Adrar à 7,7 points en dessous. Nouakchott Nord et Sud sont sous la moyenne, mais réunissent 26,2 % des emplois du pays.
- **Interprétation** : cela suggère que la chance d'avoir un emploi n'est pas la plus forte là où vivent le plus de gens.
- **Hypothèse** : une explication possible serait que les wilayas minières attirent surtout des adultes venus pour travailler (37 % de femmes en Inchiri). Il faudrait des données de migration et d'emploi par secteur pour la tester.
- **Preuve** : `dataset.csv`, colonnes `taux_occupation_14_64`, `occupes_14_64`, `part_femmes` ; la part des emplois est calculée comme occupés ÷ total des occupés.
- **Limite** : l'Inchiri ne compte que 20 603 personnes de 14-64 ans. Une moyenne par wilaya cache les écarts internes (MAUP). L'emploi est déclaré et ne dit rien de sa qualité (informel, salaire).

## Interactions justifiées

**Les six étapes du récit (tâche 2.1)**
1. **Question** : où a-t-on le plus de chances d'avoir un emploi en Mauritanie ?
2. **Contexte** : 2 804 463 personnes de 14-64 ans, 36,2 % en emploi, chômage déclaré de 26,4 % (RGPH 2023).
3. **Première observation** : la carte et le classement du taux d'occupation (Inchiri 56,9 %, Adrar 28,6 %, Nouakchott Nord et Sud sous la moyenne).
4. **Exploration** : survol, comparaison de deux wilayas, chômage par milieu urbain ou rural.
5. **Contre-exemple** : passage en effectifs (Nouakchott = 32,2 % des emplois) et nuage diplôme × emploi.
6. **Conclusion** : taux et effectifs ne désignent pas les mêmes wilayas ; thèse nuancée.

**Disposition.** Sur ordinateur : titre et contexte, puis les commandes, puis la carte à gauche et les barres à droite, puis le tableau de comparaison, le nuage (contre-exemple) et la conclusion. Sur téléphone : tout est en une colonne (carte, puis barres).

| Interaction | Question du lecteur | Ce qu'elle révèle | Ce qu'elle peut cacher ou fausser |
|---|---|---|---|
| Survol ou focus clavier (infobulle) | Quelle valeur exacte, et sur combien de personnes ? | Le taux, l'effectif, la population concernée ; ⚠ sous 50 000 personnes | Une seule wilaya à la fois ; au toucher, il faut taper |
| Clic : comparer deux wilayas | Cette wilaya fait-elle mieux qu'une autre ? que le pays ? | Écarts en points, rapports d'effectifs, valeur nationale | Le lecteur peut choisir les deux wilayas qui l'arrangent |
| Bascule taux / effectifs | Où sont les emplois en nombre ? | Nouakchott = 32,2 % des emplois | Un grand cercle peut faire oublier un taux faible ; les cercles du carton se chevauchent |
| Indicateur et filtre de milieu | Le chômage est-il surtout urbain ? | 31,0 % en ville contre 19,5 % en milieu rural ; Nouakchott hachuré (sans objet) | Les taux ruraux reposent parfois sur très peu de gens (Tiris Zemmour : 10 720 habitants), d'où l'avertissement |
| Nuage et brossage | Les wilayas plus diplômées ont-elles plus d'emploi ? | Pas de lien simple (r = 0,12 avec le chômage) | 15 moyennes, pas 15 personnes : erreur écologique |

- **Message lisible sans toucher** : oui. Le titre, le texte de première observation et la conclusion donnent les chiffres.
- **Une interaction ne change aucune conclusion** : le brossage. Il sert à situer un groupe de points sur la carte, pas à prouver quelque chose.
- **Choix éditorial** : la page s'ouvre sur le taux d'occupation, en bleu, trié du plus fort au plus faible. Le titre cite le taux et le nombre pour que le lecteur ne garde pas qu'un seul des deux.
- **Clé des barres** (tâche 2.2) : la clé est le P-code, donc si l'ordre du tableau change, chaque barre garde sa wilaya.
- **Trait national** : il vient de la ligne Total (36,22 %). La moyenne des 15 taux (38,04 %) donnerait le même poids à l'Inchiri (20 603 personnes) qu'à Nouakchott Sud (396 872) : je n'ai pas le droit de l'utiliser.
- **Ce que le classement montre et que la carte cache** : les écarts exacts (Assaba, Hodh Chargui, Guidimagha et Hodh El Gharbi tiennent en 0,8 point) et Nouakchott, invisible sur la carte. La carte montre l'opposition nord / sud que le classement ne montre pas.
- **État** (tâche 2.3) : une seule fonction modifie l'état (`changer`, appelée par les événements et `basculerSelection`). `mettreAJour` (avec `redessiner`, `surligner`, `comparer`) et `montrerInfobulle` le lisent. La page est testée à 375 px de large.
- **Transitions** (tâche 2.4) : la transition utile est le re-tri des barres entre taux et effectifs, car on suit l'Inchiri qui passe de la 1re à la dernière place. La croissance des cercles est surtout décorative.

## Ma thèse mise à l'épreuve

- **Ce que je pensais** : le taux d'occupation est plus fort à Nouakchott que dans le sud-est rural.
- **La vue qui l'a testée** : le classement en barres, puis la bascule en effectifs. Le test pouvait donner l'inverse : il suffisait que Nouakchott Nord et Sud dépassent 37,7 %.
- **Observation** : en 2023, Nouakchott Nord (33,4 %) et Nouakchott Sud (34,7 %) sont sous les quatre wilayas du sud-est (36,9 % à 37,7 %). Seul Nouakchott Ouest (44,2 %) est au-dessus (`taux_occupation_14_64`). En effectifs, Nouakchott concentre 32,2 % des emplois du pays (`occupes_14_64`).
- **Conclusion** : la thèse est **abandonnée en taux** et **vraie seulement en nombre**.
- **Interprétation** : il y a plus d'emplois à Nouakchott, mais un habitant n'y a pas plus de chances d'en avoir un.
- **Hypothèse** : en ville, plus de gens cherchent un emploi salarié et se déclarent actifs (activité de 52 % à 56 % contre 46 % dans le sud-est). Il faudrait une enquête emploi par wilaya pour le vérifier.
- **Ce qui me ferait changer d'avis une deuxième fois** : un taux d'emploi par wilaya selon les normes du BIT, et la qualité des emplois (informel, salaire). Ces données manquent dans le TP.

## Réponses Q1 à Q20

**Q1.** Sans table de correspondance, Guidimagha et les trois Nouakchott disparaissent de la carte et des calculs, sans erreur. La « moyenne nationale » ne porterait alors que sur 11 wilayas et 3,1 millions d'habitants au lieu de 4,9 : le chômage pondéré tomberait à 22,8 % au lieu de 26,4 %. C'est plus dangereux qu'une erreur, car le résultat a l'air plausible.

**Q2.** On obtient 30 lignes : chaque wilaya apparaît deux fois (2025 et 2026), une cardinalité n:1. Sur la carte, deux valeurs se disputent la même forme et la dernière écrase la première, sans le dire. Une somme mélange deux années : 117 680 inscrits au lieu de 53 148 (2025) ou 64 532 (2026). Pour rendre la clé unique, il faut filtrer une année avant la jointure, utiliser la clé wilaya + année, ou pivoter (`admis_2025`, `admis_2026`).

**Q3.** « Tiris Zemour et Inchiri » est une seule région d'enquête ; s'y ajoutent des orthographes différentes (« Hodh Echargui », « Hodh Gharbi »). Je n'ai pas le droit de copier la valeur dans les deux wilayas : elle mesure les deux ensemble, et ce serait inventer une valeur par wilaya. Deux solutions honnêtes :
- dessiner une seule forme fusionnée avec une légende qui le dit (bonus D). Coût : la carte n'a plus les mêmes unités que les autres ;
- hachurer les deux wilayas « non disponible séparément » et donner la valeur en note. Coût : on perd l'information sur 27,8 % du territoire.

**Q4.** Chômage : RGPH 2023. Internet : EDS 2019-2021 (enquête). Bac : sessions 2025 et 2026. Le sous-titre doit donner l'année et la nature de chaque source, et prévenir que les dates diffèrent. Une population de 2022 ne peut pas servir de dénominateur à des admis de 2025 : autre année, projection et pas comptage, tous âges et pas candidats, et Nouakchott y est une seule unité. Le bon dénominateur est `inscrits` ou `presents`.

**Q5.** `taux_chomage_14_64` vaut 26,43 (en % de 0 à 100) ; `taux_analphabetisme_15_plus` vaut 0,3069 (proportion de 0 à 1). Sur le même axe, l'analphabétisme serait écrasé près de 0. En écrivant « % » sans multiplier par 100, on afficherait « 0,3 % » au lieu de 30,7 % : une erreur d'un facteur 100.

**Q6.** Ce ne sont pas des zéros.
- 0 université dans OSM veut dire que personne n'en a cartographié (11 wilayas sont concernées), pas qu'il n'y en a pas.
- Le chômage rural de Nouakchott est vide parce qu'il n'y a pas de milieu rural : c'est « sans objet ».

Sur la carte, j'utilise des hachures avec une entrée de légende « sans objet : pas de milieu rural », jamais la couleur claire d'une petite valeur. Dans le code, je teste `v == null` avant de choisir la couleur.

**Q7.** Non. Nouakchott Sud a le plus de personnes en emploi (`occupes_14_64` = 137 683), mais son `taux_occupation_14_64` (34,7 %) est sous la moyenne nationale (36,2 %). C'est l'Inchiri qui a le plus fort taux (56,9 %), avec seulement 11 715 personnes en emploi.

**Q8.** En aplats, Nouakchott Sud (77 419 chômeurs), Nouakchott Nord (71 672) puis Hodh Chargui (28 659) ressortent. Le Hodh Chargui fonce une immense surface parce qu'il est peuplé, alors que son taux de chômage est un des plus bas (18,9 %). Un nombre se représente par des cercles proportionnels (`scaleSqrt`), dont l'aire suit l'effectif.

**Q9.** Avec 15 wilayas et 5 classes, les quantiles mettent toujours 3 wilayas dans la classe la plus foncée. Des valeurs très proches sont séparées : Guidimagha 37,19 % et Hodh Chargui 37,27 % sont dans deux classes différentes. Une valeur extrême est cachée : l'Inchiri (56,9 %) est dans la même classe que Nouakchott Ouest (44,2 %). Les intervalles égaux dépendent des extrêmes : l'Inchiri et le Tiris Zemmour sont seuls en haut, 11 wilayas sont dans les deux premières classes, et une classe peut être vide.

**Q10.** Pour `taux_chomage_14_64` :
- en intervalles égaux à 5 classes, seuls l'Adrar et Nouakchott Nord et Sud sont dans la classe la plus foncée, et une classe est vide. Le message est « quelques wilayas en difficulté » ;
- en quantiles à 2 classes (seuil = médiane 23,9 %), 8 wilayas sont au-dessus et 7 en dessous. Le message est « un pays coupé en deux ».

Aucune n'est fausse : les valeurs sont les mêmes. Ce qui serait trompeur, c'est de cacher la méthode et les seuils.

**Q11.** Les chômages les plus bas sont ceux de l'Inchiri (18,1 %), du Hodh Chargui (18,9 %) et du Guidimagha (19,4 %). Valeurs nationales : chômage 26,4 %, occupation 36,2 %.
- Hodh Chargui : −7,5 points de chômage, mais seulement +1,1 point d'occupation.
- Guidimagha : −7,1 points de chômage, +1,0 point d'occupation.

Leur activité est faible (46,0 % et 46,1 % contre 49,2 %) : peu de gens se déclarent à la recherche d'un emploi, donc le chômage (chômeurs ÷ actifs) baisse sans qu'il y ait plus d'emplois. L'Inchiri fait exception (−8,3 points de chômage, +20,6 points d'occupation) parce que son activité est très forte (69,4 %). Un chômage faible ne veut donc pas dire un marché du travail solide.

**Q12.** Au Tiris Zemmour, le chômage est de 35,2 % en milieu urbain, 2,0 % en milieu rural et 25,6 % au total : la valeur unique cache un écart de 33 points. Au Hodh Chargui (76 % de ruraux), le total (18,9 %) est proche du rural (17,0 %) et cache le chômage urbain (24,8 %). Pour le pays, 26,4 % cache 31,0 % en ville contre 19,5 % en milieu rural, et des wilayas allant de 18,1 % à 37,8 %.

**Q13.** L'Inchiri (18,1 % de chômage, 14 308 actifs, 2 593 chômeurs) et le Hodh Chargui (18,9 %, 151 335 actifs, 28 659 chômeurs) ont des taux voisins, mais 10,6 fois plus d'actifs au Hodh Chargui. Sans la population dans l'infobulle, le lecteur croirait que le problème a la même taille. Il ne verrait pas non plus qu'un taux calculé sur peu de personnes est fragile.

**Q14.** Ma page s'ouvre sur les taux (taux d'occupation, en bleu, trié du plus fort au plus faible). Si elle s'ouvrait sur les effectifs, Nouakchott dominerait et le lecteur conclurait « les opportunités sont à Nouakchott ». Ouverte sur le chômage en orange, Nouakchott et l'Adrar apparaîtraient comme des « zones à problème ». Triée du plus faible au plus fort, la page mettrait l'Adrar en tête. Un lecteur qui ne touche à rien garde le premier message : c'est pourquoi mon titre cite à la fois le taux et le nombre.

**Q15.** En milieu rural, le chômage le plus bas est celui du Tiris Zemmour (2,0 %), mesuré sur 10 720 habitants ruraux de tous âges, donc sur encore moins d'actifs. Je ne le mettrais pas en titre : la population est trop petite, et ma page affiche un avertissement. Pour l'EDS, la région « Tiris Zemour et Inchiri » repose sur 787 femmes et 383 hommes interrogés, et l'Adrar sur 247 hommes. Ce sont des estimations avec une marge de plusieurs points : pas de titre non plus.

**Q16.** Les wilayas les plus diplômées sont Nouakchott Ouest (13,8 % de niveau université, 21,7 % de chômage), Nouakchott Nord (5,8 % ; 35,8 %), l'Inchiri (5,5 % ; 18,1 %) et Nouakchott Sud (4,6 % ; 36,0 %). Il n'y a pas d'association claire : r = 0,12 sur 15 wilayas. Même avec une association, on ne pourrait pas dire que « former plus » change le chômage : ce sont des moyennes (erreur écologique) et la ville peut tout expliquer (confusion). Il faudrait des données individuelles (diplôme et statut de chaque personne, microdonnées du recensement), suivies dans le temps, ou l'évaluation d'un programme de formation.

**Q17.** La densité va de 2 810 hab./km² (Nouakchott Nord) à 0,3 hab./km² (Tiris Zemmour, Adrar). Les villes concentrent les universités et les diplômés (r = 0,74 entre la part urbaine et la part de niveau université). Elles concentrent aussi les personnes qui se déclarent chômeuses (r = 0,55 entre la part urbaine et le chômage), alors qu'en milieu rural on travaille souvent dans l'exploitation familiale. L'urbanisation peut donc expliquer à la fois beaucoup de diplômés et beaucoup de chômage déclaré.

**Q18.** Il y a au moins cinq problèmes :
1. les années diffèrent (2019-2021 contre 2023) ;
2. l'EDS a 14 régions, dont une fusion, donc seulement 13 wilayas sont comparables ;
3. une enquête avec marge d'erreur est comparée à un recensement ;
4. les populations diffèrent (femmes de 15-49 ans contre tous les 14-64 ans) ;
5. les noms sont écrits autrement.

Sur les 13 wilayas, r = 0,38 pour les femmes et 0,19 pour les hommes : le lien est faible. Nouakchott Nord et Sud ont beaucoup d'internautes (58,9 % et 53,6 % des femmes), mais un taux d'occupation bas. Je ne peux pas dire que les deux vont ensemble.

**Q19.** Un filtre « wilayas urbaines seulement » qui ne garderait que Nouakchott Ouest (44,2 %) face au sud-est confirmerait ma thèse en cachant Nouakchott Nord et Sud. Une interaction permet de trouver un contre-exemple si elle montre toutes les wilayas, si son résultat n'est pas connu d'avance et si elle peut aller contre la thèse (comme la bascule taux / effectifs ou le nuage complet).

**Q20.** Seul 26,4 % (RGPH 2023, ligne Total) peut être cité : c'est la même source, la même date, la même population (14-64 ans) et la même définition que la carte. Le sous-titre doit dire « chômage déclaré au recensement RGPH 2023 (décembre 2023 à janvier 2024), 14-64 ans, chômeurs ÷ actifs ». On ne peut pas comparer la carte à 14,04 % (enquête, 3e trimestre 2026), 12,1 % (ILOSTAT, 15 ans et plus) ou 10,3 % (Banque mondiale, modèle) : la méthode, l'âge et la date ne sont pas les mêmes.

## Recommandation (250 à 350 mots)

**Note à l'organisme public de l'emploi et de la formation : quelles inégalités géographiques traiter en priorité ?**

Les chiffres viennent du recensement RGPH 2023 (`dataset.csv`, population de 14-64 ans). L'emploi et le chômage y sont **déclarés** par les ménages.

**1. Nouakchott Nord et Nouakchott Sud, d'abord, pour le nombre de personnes.** Les trois wilayas de Nouakchott regroupent 45,5 % des chômeurs déclarés du pays (165 905 sur 364 975, vue « effectifs » de ma page). Nouakchott Nord et Sud ont aussi un chômage élevé (35,8 % et 36,0 %, `taux_chomage_14_64`) et un taux d'occupation sous la moyenne nationale (33,4 % et 34,7 % contre 36,2 %, carte de la partie 1).

**2. L'Adrar, ensuite, pour le taux.** C'est la wilaya où la part des 14-64 ans en emploi est la plus faible (28,6 %), avec un chômage de 37,8 % malgré une activité faible (carte bivariée). Mais ce taux repose sur 19 107 actifs seulement : aider moins de personnes est un choix d'équité à assumer.

**3. Les femmes, partout.** Elles sont moins actives que les hommes (38,5 % contre 61,6 %) et, dans le nord, beaucoup plus au chômage (Tiris Zemmour : 52,9 % contre 18,7 %).

**Limites qui pourraient changer cette recommandation.** Le chômage du recensement (26,4 %) n'est pas celui des enquêtes aux normes du BIT (14,04 % au 3e trimestre 2026) : l'ordre des wilayas pourrait changer. Un chômage bas peut cacher une faible activité (Hodh Chargui, Guidimagha). Les moyennes par wilaya cachent les écarts internes (Tiris Zemmour : 35,2 % de chômage en ville, 2,0 % en milieu rural).

**Avant d'agir, il faudrait vérifier** trois choses : le chômage par wilaya selon les normes du BIT (enquête emploi), l'âge et le diplôme des chômeurs (microdonnées du recensement), et les secteurs qui recrutent (terrain). Rien dans ces données ne montre qu'une formation réduirait le chômage : la part de diplômés et le chômage ne sont presque pas liés entre wilayas (r = 0,12).

## Journal IA

| Tâche | Outil | Demande | Gardé | Vérification | Modifié ou rejeté, et pourquoi |
|---|---|---|---|---|---|
| Tout le TP (code des parties 1 et 2, bonus A à D) | Claude (Claude Code) | Écrire le code D3 à partir de l'énoncé : jointure, classification, carte, vues liées, bonus | Le code de `starter/` | Console sans erreur. Comptes identiques à `audit_join.py` (15 jointes ; 589 + 67 = 656). Chômage recalculé égal au fichier. Pages testées à 375 px. | Rejeté : carton en haut à gauche relié par un long trait qui traversait la carte, déplacé en bas à gauche. Annotations qui cachaient les noms du Tiris Zemmour et du Hodh Chargui, replacées. Transition partagée qui plantait (« transition 1 not found »), corrigée. Densité affichée sans séparateur de milliers (« 1835,6 »), corrigée. |
| Rapport (Q1 à Q20, interprétation, recommandation) | Claude (Claude Code) | Rédiger des réponses courtes à partir des fichiers | Les textes, relus | Chaque chiffre recalculé depuis `dataset.csv` et les autres fichiers (console et script) | Aucun chiffre ne vient de l'IA sans être dans un fichier |

**Fonctions clés, avec mes mots :**
- `joindre()` (`commun.js`) part des 15 polygones et attache à chacun sa ligne du recensement, après conversion des noms. Elle refuse les clés en double et calcule les quatre mesures.
- `classer()` construit l'échelle de couleur (Jenks avec `scaleThreshold`, quantiles ou intervalles égaux) et renvoie, pour la légende, le nombre de wilayas et les bornes de chaque classe.
- `creerCarte()` cadre la projection Equal Earth sur le pays et dessine le carton de Nouakchott avec une deuxième projection.
- `changer()` est la seule fonction qui modifie l'état. `mettreAJour()` lit l'état et redessine la carte, les barres, le nuage et le tableau.
- `brancher()` attache les mêmes événements (survol, clic, clavier) à toutes les vues.

## Bonus (si faits)

**Bonus A** (`starter/bonus_A.html`) ![Bonus A](captures/bonus_A.png)
- **Palier 1** : cercles proportionnels du nombre de personnes en emploi, avec une légende de taille exacte (10 000, 50 000 et 130 000, même `scaleSqrt`).
- **Palier 2** : carte bivariée chômage × activité, avec des seuils annoncés (activité 50 % / 60 % ; chômage 21 % / 30 %). Combinaison inattendue : **l'Adrar**, seul dans la case « chômage ≥ 30 %, activité < 50 % ». Les 8 autres wilayas à faible activité ont un chômage plus bas (cases du bas de la légende).
- **Palier 3** : Dorling (aire = population de 14-64 ans). Il montre ce que les aplats cachent : Nouakchott (32,8 % des 14-64 ans) devient le plus gros groupe de cercles, alors que le Tiris Zemmour et l'Adrar rétrécissent. Il cache la forme et la position exacte des wilayas.

**Bonus B** (dans `starter/partie2.html`) ![Bonus B](captures/bonus_B_brossage.png)
- **Palier 1** : nuage diplôme × emploi (taille = population), lié à la carte par le survol et le clic.
- **Palier 2** : brossage. Le rectangle « taux d'occupation > 40 % » sélectionne Inchiri, Tiris Zemmour, Dakhlet Nouadhibou et Nouakchott Ouest. Les quatre sont au nord-ouest, sur la façade atlantique ou dans le nord minier ; aucune wilaya du fleuve ni de l'est n'en fait partie.
- **Palier 3** : petits multiples femmes / hommes, avec les mêmes échelles et la même sélection. Dans le pays, l'activité est de 38,5 % pour les femmes contre 61,6 % pour les hommes (−23,1 points), et le chômage de 28,9 % contre 24,7 %. Le plus grand écart de chômage est en Inchiri : 47,4 % pour les femmes contre 11,5 % pour les hommes (+35,9 points). L'écart s'inverse au Guidimagha (14,4 % contre 23,8 %).

**Bonus C** (`starter/bonus_C.html`) ![Bonus C ordinateur](captures/bonus_C_ordinateur.png) ![Bonus C téléphone](captures/bonus_C_telephone.png)
- **Palier 1** : deux annotations chiffrées sur la carte de la partie 1 (Inchiri, Adrar).
- **Palier 2** : récit en 5 étapes avec boutons « précédent / suivant ». Chaque étape change l'indicateur, la mesure, les wilayas mises en avant et le texte.
- **Palier 3** : le même récit au défilement (`IntersectionObserver`), testé sur téléphone. La dernière étape rend la main au lecteur (infobulle, choix de l'indicateur).

**Bonus D** (`starter/bonus_D.html`) ![Bonus D](captures/bonus_D.png)
- **Palier 1** : 67 points hors wilaya. 64 sont au sud de la frontière (Sénégal ou Mali), car l'export HOT est découpé plus large que le pays. 1 est en Mauritanie (Gorgol) selon les limites non simplifiées : il est sorti à cause de la simplification. 2 sont au bord de la côte à Nouadhibou.
- **Palier 2** : par P-code, 13 polygones sur 15 reçoivent une population et **0 sur 13 sont justes** (MR01 = Hodh Chargui dans COD-AB v03, mais Adrar dans COD-PS). Par nom, 8 sont justes et 7 restent vides (orthographe ; Nouakchott est 1 unité contre 3 sur la carte). Population 2022 projetée : 4 372 038, contre 4 927 532 au recensement 2023 (+12,7 %). **Règle :** après une jointure par code, afficher les noms des deux fichiers côte à côte et compter les lignes justes ; une jointure sans erreur n'est pas une jointure juste.
- **Palier 3** : carte EDS de l'usage d'internet par les femmes, avec Tiris Zemmour + Inchiri dessinés en une seule forme (contour en tirets), et le nombre de femmes interrogées affiché pour chaque région. Aucune valeur n'est donnée séparément à une des deux wilayas.

**Bonus E** : `index.html` à la racine relie toutes les pages, et tous les chemins sont relatifs. Pour déployer : pousser le dossier sur un dépôt GitHub public, puis *Settings → Pages → Deploy from a branch → main / (root)*. L'adresse est à ajouter en tête du rapport.
