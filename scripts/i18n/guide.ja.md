# Japanese translation guide

Write the way a Japanese engineer explains Genesis World to a colleague: natural Japanese, with English kept where it
is the name of code or a term the reader searches for. The terms are in `glossary.ja.yaml`. This guide says how to use
them.

## Choosing a term

| Kind of word | Write it as | Examples |
| --- | --- | --- |
| Established Japanese word | Japanese | 環境, 設定, 初期化, 剛体, 摩擦 |
| Established loanword | Katakana | シミュレーション, レンダリング, センサー, テンソル, メッシュ, シーン |
| Specialist term with a Japanese rendering | Japanese, with the English at its first use on a page, as the glossary lists it under `specialist` | 逆運動学（inverse kinematics）, 自由度（degree of freedom） |
| Specialist term with no established word | English, as the glossary lists it under `keep` | geom, morph, taxel |
| Code identifier, option, file, command | Unchanged, in backticks | `gs.Scene`, `scene.step()`, `dt` |
| Product or library | Original spelling | Genesis World, PyTorch, Quadrants |
| Common acronym | English | GPU, API, URDF, MJCF |
| Solver method | The Japanese name with the English name and acronym at its first use, then the acronym | 有限要素法（finite element method、FEM）, then FEM |

Do not transliterate a term that has no established Japanese word, such as タクセル or
ジオム: keep it in English. Use シミュレーション and シーン for the Genesis World concepts,
and do not alternate them with 模擬実験 or 場面.

## English in parentheses

Give the English after a specialist term at its first use on a page, in full-width parentheses: 逆運動学（inverse
kinematics）. A heading counts as a use, except the page title. Write the Japanese alone after that.

Leave common words and loanwords without English: シミュレーション, センサー, カメラ, 環境 and GPU need none.

| Write | Avoid |
| --- | --- |
| ドメインランダム化（domain randomization）は、物理特性をランダムに変える手法です。 | シミュレーション（simulation）環境（environment）の物理特性（physical properties）を変えます。 |

## Concepts and code

Write a concept in Japanese, and a code identifier in backticks. Name the kind of an identifier where the page introduces it or where the sentence needs it.

| Concept | Code |
| --- | --- |
| シーンを作成します。 | `gs.Scene` クラスのインスタンスを作成します。 |
| タイムステップを設定します。 | `dt` オプションを設定します。 |
| エンティティを追加します。 | `scene.add_entity()` メソッドを呼び出します。 |

## Example

English: Create a scene, add a rigid entity, and build the scene. Call `scene.step()` to advance the simulation by
one timestep. Each sensor reads its measurement in every parallel environment.

- **Write:** シーンを作成し、剛体エンティティを追加してから、シーンをビルドします。`scene.step()` を呼び出して、シミュレーションを 1 タイムステップ進めます。各センサーは、すべての並列環境で測定値を読み取ります。
- **Too much English:** Scene を作成し、rigid entity を追加してから build します。`scene.step()` を呼び出して simulation を 1 timestep 進めます。各 sensor はすべての parallel environment で measurement を読み取ります。
- **Off the glossary:** 場面を作成し、剛体の実体を追加してから場面を構築します。`scene.step()` を呼び出して模擬実験を 1 時間刻み進めます。各感知器はすべての並列環境で測定値を読み取ります。
- **Over-annotated:** シーン（scene）を作成し、剛体（rigid body）エンティティを追加してから、シーンをビルド（build）します。各センサー（sensor）は、すべての並列環境（environment）で測定値を読み取ります。

## Conventions

| Aspect | Rule |
| --- | --- |
| Register | です・ます調 throughout. A short list item may end in a noun (体言止め). |
| Wordiness | Write 〜できます for 〜することができます. Write 〜です for 〜になります or 〜となります only where nothing changes state: 速度が 0 になります stays. |
| Instructions | 〜します for a step. 〜してください only for a request, such as a warning. |
| Address | Leave the reader unnamed, never あなた. Write 私たち only where the English says "we" for the Genesis World team. |
| Headings | Short noun phrases: シーンのビルド, センサーの追加. |
| Spacing | One half-width space between Japanese and Latin text, numbers or code: Python で, 4096 個の環境, `step()` を. No space next to full-width punctuation: geom（ジオメトリ）, `step()`。 |
| Numbers and units | A half-width space before a unit: 16 GB, 0.01 秒. |
| Long vowel | The glossary and established technical spellings come first: テンソル, ベクトル. Otherwise write ー for an English ending in -er, -or, -ar, -cy or -gy: センサー, レンダラー, ビューアー, アクチュエーター, パラメーター, トポロジー. Write none for -ty, -ry or -re: セキュリティ, メモリ, ライブラリ, テクスチャ. |
| Katakana compounds | Join without a middle dot: タイムステップ, レイトレーサー. |
| Characters | Kana and kanji full-width. Latin letters and numbers half-width. |
| Punctuation | 、 and 。 in Japanese sentences, and full-width （） and ？ in Japanese sentences, including around a parenthesized English term. Half-width punctuation only inside English phrases and code. |
| Error messages | Keep the English message, and explain it in Japanese. |

## Sources

- [Kubernetes Japanese localization guide](https://kubernetes.io/ja/docs/contribute/localization/)
- [JTF Japanese standard style guide](https://www.jtf.jp/tips/styleguide)
- [Mozilla Japan editorial guideline](https://github.com/mozilla-japan/translation/wiki/Editorial-Guideline)
