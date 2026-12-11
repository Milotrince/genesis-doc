# French translation guide

Write the way a French engineer explains Genesis World to a colleague: natural French, with English kept where it is
the name of code or a term the reader searches for. The terms are in `glossary.fr.yaml`. This guide says how to use
them.

## Choosing a term

| Kind of word | Write it as | Examples |
| --- | --- | --- |
| Established French word | French | simulation, rendu, environnement, scène, capteur, maillage, corps rigide |
| Established English loanword | English | plugin, pipeline, benchmark |
| Specialist term with a French rendering | French, with the English at its first use on a page, as the glossary lists it under `specialist` | cinématique inverse (inverse kinematics), coupleur (coupler) |
| Specialist term with no established word | English, as the glossary lists it under `keep` | geom, morph, taxel |
| Code identifier, option, file, command | Unchanged, in backticks | `gs.Scene`, `scene.step()`, `dt` |
| Product or library | Original spelling | Genesis World, PyTorch, Quadrants |
| Common acronym | English | GPU, API, URDF, MJCF |
| Solver method | The French name with the English name and acronym at its first use, then the acronym | méthode des éléments finis (finite element method, FEM), then FEM |

A kept English term takes the gender of its French equivalent and a French plural: une geom, des geoms, un morph,
des taxels. An identifier stays invariant.

## English in parentheses

Give the English after a specialist term at its first use on a page, separated by a space: cinématique inverse
(inverse kinematics). A heading counts as a use, except the page title. Write the French alone after that.

Leave common words without English: simulation, capteur, caméra, environnement and GPU need none.

| Write | Avoid |
| --- | --- |
| La randomisation de domaine (domain randomization) fait varier les propriétés physiques. | L'environnement (environment) de simulation (simulation) fait varier les capteurs (sensors). |

## Concepts and code

Write a concept in French, and a code identifier in backticks. Name the kind of an identifier where the page introduces it or where the sentence needs it.

| Concept | Code |
| --- | --- |
| Créez une scène. | Créez une instance de la classe `gs.Scene`. |
| Réglez le pas de temps. | Réglez l'option `dt`. |
| Ajoutez une entité. | Appelez la méthode `scene.add_entity()`. |

## Example

English: Create a scene, add a rigid entity, and build the scene. Call `scene.step()` to advance the simulation by
one timestep. Each sensor reads its measurement in every parallel environment.

- **Write:** Créez une scène, ajoutez-y une entité rigide, puis construisez-la. Appelez `scene.step()` pour faire
  avancer la simulation d'un pas de temps. Chaque capteur relève sa mesure dans tous les environnements parallèles.
- **Too much English:** Créez une scene, ajoutez une rigid entity, puis buildez la scene. Appelez `scene.step()` pour
  avancer la simulation d'un timestep. Chaque sensor lit son measurement dans chaque parallel environment.
- **Over-annotated:** Créez une scène (scene), ajoutez une entité rigide (rigid body), puis construisez (build) la
  scène. Chaque capteur (sensor) lit sa mesure dans chaque environnement (environment) parallèle.

## Conventions

| Aspect | Rule |
| --- | --- |
| Address | « vous », and the imperative for a step: Installez, Appelez, Réglez. « nous » for the Genesis World team where the English says "we", never to escort the reader (« nous allons voir »). Avoid « Veuillez ». |
| Headings | Sentence case: Construire la scène, Ajouter un capteur. |
| Spacing | A non-breaking space (U+00A0) before « : », inside « », and between a number and its unit: 0,01 s, 20 %. A narrow non-breaking space (U+202F) before « ; » and « ? ». Never `&nbsp;`. |
| Quotation marks | « » for a quotation in prose. Straight quotes inside code. |
| Numbers | A decimal comma and a narrow non-breaking space (U+202F) between thousands in prose: 0,01 s, 4 096 environnements. A decimal point inside code. Units in French: 16 Go. |
| Capitals | Keep the accents: À propos, Éléments finis. |
| Abbreviations | « par exemple » and « c'est-à-dire » in running text, « ex. » only inside parentheses. |
| Anglicisms | Write « prendre en charge » for support, « bibliothèque » for library, and « écrire du code pour » for writing code against. « Éventuellement » means possibly: write « finir par », « finalement » or « à terme » for eventually, as the sentence needs: le solveur finit par converger. |
| Error messages | Keep the English message, and explain it in French. |

## Sources

- [Kubernetes French style guide](https://kubernetes.io/fr/docs/contribute/style/style-guide/)
- [MDN French writing style guide](https://developer.mozilla.org/fr/docs/MDN/Writing_guidelines/Writing_style_guide)
- [Google developer documentation style guide: translation](https://developers.google.com/style/translation)
