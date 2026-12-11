# Korean translation guide

Write the way a Korean engineer explains Genesis World to a colleague: natural Korean, with English kept where it is
the name of code or a term the reader searches for. The terms are in `glossary.ko.yaml`. This guide says how to use
them.

## Choosing a term

| Kind of word | Write it as | Examples |
| --- | --- | --- |
| Established Korean word | Korean | 환경, 설정, 초기화, 강체, 마찰 |
| Established loanword | Hangul | 시뮬레이션, 렌더링, 센서, 텐서, 메시, 씬 |
| Specialist term with a Korean rendering | Korean, with the English at its first use on a page, as the glossary lists it under `specialist` | 역기구학(inverse kinematics), 자유도(degree of freedom) |
| Specialist term with no established word | English, as the glossary lists it under `keep` | geom, morph, taxel |
| Code identifier, option, file, command | Unchanged, in backticks | `gs.Scene`, `scene.step()`, `dt` |
| Product or library | Original spelling | Genesis World, PyTorch, Quadrants |
| Common acronym | English | GPU, API, URDF, MJCF |
| Solver method | The Korean name with the English name and acronym at its first use, then the acronym | 유한 요소법(finite element method, FEM), then FEM |

Do not transliterate a term that has no established Korean word, such as 택셀 or 지옴: keep it in English.
Use 시뮬레이션 and 씬 for the Genesis World concepts, and do not alternate them with 모의실험 or 장면.

## English in parentheses

Give the English after a specialist term at its first use on a page, as 한글(English) with no space before the
parenthesis. A heading counts as a use, except the page title. Write the Korean alone after that.

Leave common words and loanwords without English: 시뮬레이션, 센서, 카메라, 환경 and GPU need none.

| Write | Avoid |
| --- | --- |
| 도메인 무작위화(domain randomization)는 물리 속성을 무작위로 바꾸는 기법입니다. | 시뮬레이션(simulation) 환경(environment)의 물리 속성(physical properties)을 바꿉니다. |

## Concepts and code

Write a concept in Korean, and a code identifier in backticks. Name the kind of an identifier where the page introduces it or where the sentence needs it.

| Concept | Code |
| --- | --- |
| 씬을 생성합니다. | `gs.Scene` 클래스의 인스턴스를 생성합니다. |
| 타임스텝을 설정합니다. | `dt` 옵션을 설정합니다. |
| 엔티티를 추가합니다. | `scene.add_entity()` 메서드를 호출합니다. |

## Example

English: Create a scene, add a rigid entity, and build the scene. Call `scene.step()` to advance the simulation by
one timestep. Each sensor reads its measurement in every parallel environment.

- **Write:** 씬을 생성하고 강체 엔티티를 추가한 뒤 빌드합니다. `scene.step()`을 호출해 시뮬레이션을 한 타임스텝
  진행합니다. 각 센서는 모든 병렬 환경에서 측정값을 읽습니다.
- **Too much English:** Scene을 생성하고 rigid entity를 추가한 뒤 build합니다. `scene.step()`을 호출하여
  simulation을 한 timestep 진행합니다. 각 sensor는 모든 parallel environment에서 measurement를 읽습니다.
- **Off the glossary:** 장면을 만들고 강체 개체를 추가한 뒤 장면을 구축합니다. `scene.step()`을 호출하여 모의실험을 한
  시간 단계만큼 진행합니다. 각 감지기는 모든 병렬 환경에서 측정값을 읽습니다.
- **Over-annotated:** 씬(scene)을 생성하고 강체(rigid body) 엔티티를 추가한 뒤 씬을 빌드(build)합니다. 각
  센서(sensor)는 모든 병렬 환경(environment)에서 측정값을 읽습니다.

## Conventions

| Aspect | Rule |
| --- | --- |
| Register | 합니다체 for complete sentences. A heading, label, table cell or short list item may be a noun phrase. |
| Instructions | A verb in 합니다체: 설치합니다, 호출합니다, 설정합니다. Never 하십시오 or 하세요. |
| Address | Leave the reader unnamed, never 당신. Write 저희 only where the English says "we" for the Genesis World team. |
| Headings | Short noun phrases: 씬 빌드, 센서 추가. |
| Spacing | A space between a Korean word and an English word or code, and none before a particle: 강체 geom, geom을. |
| Particles | Attach directly to English and code, chosen by the pronunciation: GPU를, `step()`을, model로. |
| Numbers and units | Arabic numerals with a decimal point, and a space before a Latin unit: 16 GB, 0.01초. |
| Punctuation | Half-width: . , : ( ). |
| Translationese | Avoid 되어지다, chains of 에 대한 and 에 있어서, and 들 on every plural noun. |
| Error messages | Keep the English message, and explain it in Korean. |

## Sources

- [Kubernetes Korean localization guide](https://kubernetes.io/ko/docs/contribute/localization_ko/)
- [Kubernetes Korean localization best practices](https://kubernetes.io/ko/docs/contribute/localization_ko_best_practice/)
- [Google developer documentation style guide: translation](https://developers.google.com/style/translation)
