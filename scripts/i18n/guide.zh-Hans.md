# Simplified Chinese translation guide

Write the way a Chinese engineer explains Genesis World to a colleague: natural Chinese, with English kept where it is
the name of code or a term the reader searches for. The terms are in `glossary.zh-Hans.yaml`. This guide says how to
use them.

## Choosing a term

Chinese translates technical words rather than transliterating them, so most terms take a Chinese rendering.

| Kind of word | Write it as | Examples |
| --- | --- | --- |
| Established Chinese term | Chinese | 仿真, 渲染, 环境, 场景, 传感器, 张量, 网格, 刚体 |
| Specialist term with a Chinese rendering | Chinese, with the English at its first use on a page, as the glossary lists it under `specialist` | 逆运动学（inverse kinematics）, 耦合器（coupler） |
| Specialist term with no established word | English, as the glossary lists it under `keep` | geom, morph, taxel |
| Code identifier, option, file, command | Unchanged, in backticks | `gs.Scene`, `scene.step()`, `dt` |
| Product or library | Original spelling | Genesis World, PyTorch, Quadrants |
| Common acronym | English | GPU, API, URDF, MJCF |
| Solver method | The Chinese name with the English name and acronym at its first use, then the acronym | 物质点法（material point method，MPM）, then MPM |

Write 仿真 for simulation, the word of the robotics and engineering literature, rather than 模拟. Use the Mainland term where it differs from the Taiwan one: 执行器, 默认, 内存, 对象, never 致动器, 预设, 记忆体, 物件.

## English in parentheses

Give the English after a specialist term at its first use on a page, in full-width parentheses with no space around
them: 逆运动学（inverse kinematics）. A heading counts as a use, except the page title. Write the Chinese alone after that.

Leave common words without English: 仿真, 传感器, 相机, 环境 and GPU need none.

| Write | Avoid |
| --- | --- |
| 域随机化（domain randomization）是随机改变物理属性的方法。 | 在仿真（simulation）环境（environment）中改变物理属性（physical properties）。 |

## Concepts and code

Write a concept in Chinese, and a code identifier in backticks. Name the kind of an identifier where the page introduces it or where the sentence needs it.

| Concept | Code |
| --- | --- |
| 创建场景。 | 创建 `gs.Scene` 类的实例。 |
| 设置时间步长。 | 设置 `dt` 选项。 |
| 添加实体。 | 调用 `scene.add_entity()` 方法。 |

## Example

English: Create a scene, add a rigid entity, and build the scene. Call `scene.step()` to advance the simulation by
one timestep. Each sensor reads its measurement in every parallel environment.

- **Write:** 创建场景，添加一个刚体实体，然后构建该场景。调用 `scene.step()` 将仿真推进一步。每个传感器在所有并行环境中读取测量值。
- **Too much English:** 创建 scene，添加一个 rigid entity，然后 build scene。调用 `scene.step()` 将 simulation 推进一个 timestep。每个 sensor 在所有 parallel environment 中读取 measurement。
- **Over-annotated:** 创建场景（scene），添加一个刚体（rigid body）实体，然后构建（build）场景。每个传感器（sensor）在所有并行环境（environment）中读取测量值。

## Conventions

| Aspect | Rule |
| --- | --- |
| Address | 你, never 您. |
| Voice | Direct, short sentences. Use 被 where the affected object is the topic: 超出范围的值会被截断. Write 初始化 for 进行初始化. |
| Headings | Short verb-object phrases for tasks (构建场景, 添加传感器), and noun phrases for concepts (并行仿真). |
| Spacing | One half-width space between Chinese and Latin text, numbers or code: 用 Python 编写, 4096 个环境, 调用 `step()`. No space next to full-width punctuation. |
| Punctuation | Full-width in Chinese sentences: ，。：；？（）. The enumeration comma 、 between the items of a list in a sentence. Half-width punctuation inside English and code. |
| Quotation marks | “ ” for a quotation, ‘ ’ inside it. |
| Numbers and units | Arabic numerals, and a space before a Latin unit: 16 GB. No space before % or °: 50%, 90°. |
| Emphasis | Bold, never italics. |
| Error messages | Keep the English message, and explain it in Chinese. |

## Sources

- [Kubernetes Simplified Chinese localization guide](https://kubernetes.io/zh-cn/docs/contribute/localization_zh/)
- [Chinese technical writing style guide (ruanyf/document-style-guide)](https://github.com/ruanyf/document-style-guide)
