# Documentation Style Guide

This guide defines how we write documentation for Genesis World: how the prose should read, what belongs on a page, how to structure it, and how to mark it up. It is prescriptive, describing the standard we are moving *toward* rather than how every existing page reads today, so bring any page you touch closer to it.

The voice follows the Genesis brand voice: write the way we build, with no unnecessary parts. New writers read this
guide before their first docs pull request.

Our model is the class of technical documentation that developers actively enjoy using: Stripe, Django, and the Python standard library. What those share is a set of habits rather than a house style. They respect the reader's time, they are accurate to a fault, and they read as one voice across many authors.

---

## 1. Principles

Every rule below descends from five principles. When a rule doesn't fit a situation, reason from these instead.

1. **The reader is trying to get something done.** Documentation is a tool. Optimize for the reader who is stuck, skimming, and slightly frustrated, rather than for the one with time to read top to bottom.
2. **Run every code block and check every claim against the genesis-world commit the docs pin** (`genesis-world.ref`). A single wrong argument name or stale output destroys trust in the whole page.
3. **Lead with a correct, runnable example.** It answers more questions than three paragraphs of description.
4. **One voice.** A reader should not be able to tell that fifty people wrote these pages. Consistency in terminology, structure, and tone is worth more than any individual author's preference.
5. **Delete sentences that fail to help the reader, and shorten every sentence that can be shorter without losing meaning.** A reason attached to an instruction is meaning, so it stays: see §2 on explaining, then instructing.

### Who reads these pages

Engineers and researchers read these pages. They came for the work, and they will test what we claim. Assume
they know basic Python, so explain what is specific to Genesis World and never the language itself.

| Reader | What they want | What that means for the page |
|---|---|---|
| Someone trying to use the code | To get it running | Install steps and a working example before anything else |
| A researcher judging the work | Proof | Numbers, methods, and links they can check |
| A possible hire | A sense of how we work | Clear, careful writing is the signal |
| A reader with English as a second language | To understand on the first read | Short sentences, plain words, no idioms |

---

## 2. Voice and tone

Write the way a senior engineer explains something to a capable colleague: state the outcome, give the reason, and stop. Being short comes from knowing what you want to say, never from cutting sentences in half, so a sentence keeps its "because" while everything else that can go, goes.

The brand voice has three tones, and each one has a plain meaning on a docs page.

| Tone | On a docs page | Do | Don't |
|---|---|---|---|
| Precise (no filler) | State the outcome, then explain it | Give exact versions, numbers, and commands. Use the active voice. | Open with background. Write "various improvements". |
| Restrained (nothing extra) | Let the results carry the excitement | Report the benchmark and stop | Use superlatives, exclamation marks, or emoji |
| Deliberate (lead, don't follow) | Decide what the reader should do next, and say it | End on one clear next step. Explain choices: "Genesis World uses X because Y." | Leave a thread open with "we'll look into it" |

**State limitations as facts.** A known limitation is information the reader needs, so state it plainly and
point to the tracking issue: ✅ "Soft-body contact is not supported yet. Tracking in #123." Hedging is the vague
version of the same sentence: ❌ "We hope to potentially support this at some point in the future."

**Cut writing that costs the reader time:**

- ❌ "…or simply use `'dumb'` if you are a black-and-white person." (a joke that leaves the option undocumented)
- ❌ "You can stop here if you want, but if you are patient enough, let's walk through it step by step together." (narrator escorting the reader)
- ❌ "…up to 10~80x (yes, this is a bit sci-fi) faster…" (an aside standing in for the methodology)
- ✅ "Genesis World parallelizes simulation across environments on the GPU, measured at up to 10–80× the throughput of prior GPU-accelerated simulators without trading away accuracy. See the [blog post](…) for methodology."

**Keep marketing out of the docs.** Write no superlatives ("world's fastest", "unprecedented", "effortless") anywhere, including the landing pages and the README. State capabilities as facts the reader can verify, and let benchmarks live behind a link. Specificity is what makes a claim credible.

- ✅ "Parallel simulation runs across environments on a single GPU. See [benchmarks](…) for measured throughput."
- ❌ "Genesis World is the world's fastest physics engine, with unprecedented speed."

**Be decisive about the recommended path.** Where we have a recommendation, name it and move the alternatives to a note: "Use X" beats "you might want to consider using X". Where there is genuinely no recommendation, say so and give the reader the criterion to decide by.

### Who speaks

Choosing the subject of a sentence deliberately is most of what makes these pages sound like one person.
Three forms carry almost all of them.

- **You** for the reader: "You can pin individual particles after building", "Anything you omit uses its
  defaults." A step in a numbered procedure is a bare imperative: "Install PyTorch."
- **Genesis World** for what the software does, and for its conventions and defaults: "Genesis World compiles
  the kernels on the first build", "Genesis World uses one Y-up mapping."
- **We** for the Genesis World team, where people speak to the reader: a recommendation ("We recommend Nyx over
  the LuisaCompute ray tracer") or an invitation to contribute.

An imperative replaces an instruction, and never a statement of fact or of capability: "Almost every component
is configured through an Options class" describes the library, and "Configure almost every component through an
Options class" orders the reader to do something nobody does. A page's defining sentence stays a definition.
Where the fact needs an actor, give it a real one: ✅ "Genesis World constructs the solvers for you." ❌ "You
rarely construct a solver directly."

Cut a relative clause whose only content is that the value came from the reader: "rotated by any `euler_offset`
you supply", "the `n_envs` you passed", "the mesh file you gave it". Naming the option already says where its
value comes from, and the clause pushes the fact to the end of the sentence. ✅ "rotated by `euler_offset`."

Do not use "we" or "our" for a convention, a default, or a component. The reader needs to know what the software
does, and "Genesis World" names it. ✅ "Genesis World uses one options object per component." ❌ "We chose one
object per component." ✅ "Nyx, the Genesis World path tracer" ❌ "Nyx, our path tracer". Never use "we" to escort
the reader: "let's walk through it together", "now we will look at the viewer". The reader is reading, not
accompanying you.

Keep the verbs active. "Parallelism is turned on when the scene is built" has nobody in it, while "enable
parallelism at build time" is both shorter and an instruction. When you catch yourself writing "is handled",
"is performed", or "can be configured", find the actor and put them in front, or recast the sentence as an
imperative. This holds for headings too: prefer "Composing a scene from options" over "A scene is assembled
from options".

Name the actor even when the subject of the passive is the topic of the paragraph. ✅ "The constraint solve and
the broad phase skip a sleeping island." ❌ "A sleeping island is skipped by the constraint solve and by the broad
phase." Keep a passive only when the actor is unknown or does not matter to the reader: "The state is batched
over environments." After the change, check the next sentence: a pronoun or a modifier that referred to the old
subject may now refer to the new one.

### Explain, then instruct

Every non-obvious step gets its reason in the same sentence as the instruction, and the reason goes first when
it is what makes the instruction make sense.

- ✅ "Genesis World compiles GPU kernels just-in-time, so `scene.build()` is an explicit step. It allocates
  device memory, creates the simulation data fields, and triggers that compilation."
- ❌ "Call `scene.build()`. It allocates memory and compiles kernels."

Say what goes wrong without the step, when something does. Say what the value means in the reader's terms,
not the solver's. When a default exists, say why it is the default. A reader who understands why `build()` is
required will remember it forever; a reader who was told to call it will forget by the next page.

Cut repetition rather than length. Explaining the same fact twice on one page is what to remove; the
explanation itself stays.

A section's opening thesis is not repetition. "Not every solver runs in every scene", "A single environment
cannot keep a GPU busy", and the sentence bridging from the page the reader just finished all look redundant
against the detail that follows them, and cutting them leaves the section opening mid-argument.

### Ornament is not warmth

Warming up cold prose tempts you into decoration, which reads as written-by-machine just as badly as clipped
prose does. Both of the following say the same thing; the second one wastes the reader's attention on
a flourish and then editorializes about stiff gains.

- ✅ "`set_dofs_force_range` caps the controller's output."
- ❌ "`set_dofs_force_range` then caps what the controller is allowed to ask for, which is the limit that
  keeps a stiff gain from launching the arm."

If a shorter structure carries the same fact, use the shorter structure. Warmth comes from an audible author
and a reason attached to an instruction, never from ornament. Specifically:

- **Personification.** "The dynamics never get a say", "ask for a GPU backend", "this tutorial gives the arm
  something to hold onto". Software and options do not want, allow, or offer. ✅ "`set_*` writes the robot
  state directly, without consulting the dynamics."
- **Abstract restatement.** "Parallelism belongs to the scene rather than to the entities in it" says less
  than the concrete instruction it replaced. ✅ "Choose the number of copies when you build the scene."
- **Aphoristic contrast.** "Two families of methods read alike and behave nothing alike." ✅ "`set_*` and
  `control_*` look similar and do different things."
- **Rhetorical framing before the fact.** "Training a policy takes millions of steps, and stepping one robot
  at a time is no way to collect them." ✅ "Training a policy takes millions of interaction steps, so you
  want many environments running at once."
- **Editing by synonym.** Changing "skipping the PD controller" to "bypassing the PD controller" alters
  nothing a reader experiences. If an edit does not change what a sentence says or how it reads, drop it.
- **Inventing a claim to sound helpful.** "Confusing them is the most common way a first control loop goes
  wrong", "a model tuned for another simulator rarely feels right in this one". Neither is something we
  measured. Write the fact you can defend: "gains from another model rarely transfer unchanged."
- **Wrapping an instruction in a metaphor.** "A sentence that fails to help the reader act hides one that
  does, so delete it" makes the reader decode an image to find the instruction. Lead with the imperative and
  stop: ✅ "Delete sentences that fail to help the reader."
- **Vague cost metaphors.** "You pay for that", "it does not come for free", "this is not cheap". Pay what,
  in what units, and compared to what? Name the cost: ✅ "IPC costs more per step than the legacy coupler."
- **Stating what the reader already knows.** "Shape primitives need no file at all" tells someone who just
  read the word "primitive" nothing. ✅ "The shape primitives are `Plane`, `Box`, …". The same goes for a
  sentence explaining that a default is the value used when you pass nothing, or that a getter returns the
  thing it is named after. If a reader could infer it from the name or the previous sentence, cut it.

### Rhythm

Short sentences are the goal, and telegraph style is how they go wrong: every sentence five words long,
starting with a verb, sitting on its own line. Write a paragraph that makes one point and then stops.

**Give each fact its own sentence.** Split a sentence that joins two independent facts with "and", a comma, or a
colon.

- ✅ "Pre-step callbacks run first. Any of them can skip the step."
- ❌ "Pre-step callbacks run first, and any of them can skip the step."

**Keep the word that names the relationship.** When one fact causes the other, keep "because" or "so" inside a
short sentence. When the sentence is long, split it and put "therefore" in the second half. A split that drops the
connecting word makes the reader guess how the two facts relate.

- ✅ "The weights vary smoothly as the particle moves. A particle that crosses a cell boundary therefore causes no
  jump in force."
- ❌ "The state is exposed only at step boundaries. The physics runs at a finer interval than the controller."

"Therefore" goes next to the verb, without a semicolon: "Every integrator therefore treats joint damping
implicitly." Fragments belong in a list, a table, or a code comment, and read as curt in prose.

- ✅ "The first build is slow because Genesis World compiles GPU kernels on the fly. Later runs load them
  from cache and start immediately."
- ❌ "The first build is slow. Kernels compile on the fly. Later runs reuse the cache. Only the first one
  is slow."

Bold-lead bullets are a real format, and a page made entirely of them is a slide deck. Use them where the lead
phrase is the index the reader scans for, as in the lists on this page, and write paragraphs everywhere else.
When a page runs three bulleted sections back to back, at least one of them wanted to be prose. §4 says when a
sentence becomes a list.

### Anti-patterns

The habit, then the replacement.

- **Preamble.** A page that opens with a tour of itself, or a section that restates its own heading. Open on
  the fact the reader came for.
- **Fragments as statements.** "Fully differentiable." becomes "Gradients flow through the physics."
- **Restating the reason.** Give it once, in the same sentence as the claim: "Prefer `expand` over `repeat`,
  because it returns a view."
- **Oblique verdicts.** "Comments earn their place", "X belongs here", "X is the right tool". Use the
  imperative: "Comment only what the code cannot say."
- **Trailing purpose clauses that pitch.** "…which is what makes it the tool for modeling a suction gripper."
  State the capability and stop: "…so a suction gripper can pick an object up and release it."
- **Headings and bullet leads that say nothing.** A short punchy label is good ("One scene, one state",
  "Differentiable by design"); a label that only sets a mood is not ("Built for the future", or "Unified, not
  bolted together", which defines by negation before it defines anything).
- **Rhetorical setup.** "Here's the thing", "The catch?", "But wait", "It turns out that". Start at the
  content.
- **Definition by contrast.** "A hybrid entity is not a single solver's object" makes the reader hold a wrong
  model in their head before you correct it. Say what the thing is: "A hybrid entity pairs two entities that
  share one scene and one timestep."
- **Uniform hedging.** "You might want to consider possibly using X" is three hedges around one
  recommendation. Be decisive where we have a recommendation, and say so plainly where we do not: "Use the
  Newton solver", or "either value works, so pick by which failure you would rather debug".
- **Emphatic capitals, bold slogans, and exclamation marks.** Replace the emphasis with a better fact, and
  reserve bold for the term being defined rather than for a whole clause. Write no exclamation marks.
- **Question headings.** "How to navigate this user guide?" and "Have feedback for us?" are slower to scan
  than a label. A heading names what the section holds: "Feedback".
- **Apologizing in advance.** "We understand that our content may require urgent updates. Our team is on it!"
  apologizes before the reader has found a problem, then cheers. Ask for the report and say where to send it.
- **Narrating history.** "This option was previously called `n_worlds`", "we have now added USD support". A
  page describes what is true at the current version, and version history lives in the changelog.
- **Em dashes.** Default to a colon, a comma, or a full stop, and keep at most one per paragraph for a
  genuine aside. When a phrase introduces or defines what follows, a colon is the punctuation you want.
- **False concession.** "While the rasterizer has limitations, it remains a solid choice." State the actual
  tradeoff: "The rasterizer cannot do refraction, and it renders a frame in milliseconds instead of seconds."
- **Rhetorical question openers.** "What if you could simulate thousands of robots at once?" Make the claim.
- **Copula dressing.** "serves as", "features", "boasts", "offers", "provides" where "is" or "has" would do.
  ✅ "`Scene` has a `simulator` and a `visualizer`." ❌ "`Scene` serves as a container that features both a
  simulator and a visualizer."
- **Vague attribution.** "Experts recommend", "it is generally considered". Either we recommend it, and say
  so, or a source does, and you cite it.
- **Superficial -ing clauses.** "…, highlighting the flexibility of the solver", "…, reflecting the unified
  design". These read as analysis and carry no fact. Delete, or replace with the fact.
- **Hyphenated adjective pileups.** "a high-quality, well-tested, production-ready renderer". Keep one
  modifier, and pick the one you can defend.
- **Bullet lists of unrelated noun phrases.** A list of noun phrases works when a complete sentence introduces it
  and every item is the same kind of thing, such as the parts of a constraint or the backends of `gs.gpu`. Write
  prose when the reader has to work out what the items share.
- **Synonym cycling.** Rotating "environment", "world", and "instance" for one concept makes the reader
  wonder whether you meant three things. Pick the term from §6 and repeat it.

### State what is

Drop "not X", "unlike Y", and "does not …" unless the negation is the literal specification, or the reader
genuinely arrives believing the opposite. If a property is not mentioned, it does not exist, and defending
against an objection nobody raised only plants it.

- ✅ "`scene.add_camera()` returns a camera you drive yourself. Call `render()` for pixels and
  `start_recording()` for video."
- ❌ "`scene.add_camera()` does not return a sensor. Unlike a camera sensor, you do not read it with
  `read()`; instead you drive it yourself."

The exception is a real choice between two things we ship, where the contrast *is* the information a reader
came for. A comparison table earns its negations, and so does one clause separating the camera sensor from the
visualization camera. Three paragraphs of it does not.

### Words and phrases to avoid

Nobody says these out loud.

- "reach for", "dive into", "delve", "unpack" (except a tuple), "leverage" as a verb, "surface" as a verb,
  "spin up", "seamlessly", "effortlessly", "simply", "easy", and "just" as a minimizer. A step that is easy
  for one reader is not easy for everyone, and calling it easy tells the stuck reader they are the problem.
- "cutting-edge", "industry-leading", "revolutionary", "groundbreaking", "world-class", "unlock", "thrilled",
  "excited", "incredible". Each one claims without proving.
- "it's worth noting", "it's important to understand", "keep in mind", "note that" as a sentence opener,
  "that said", "at the end of the day", "the key insight here". Conjugating around one of these does not
  count. If the fact matters, state it; if it does not, delete it.
- "robust", "seamless", "crucial", "comprehensive", "powerful", "elegant" as unearned adjectives. Name the
  property instead: "stable under large deformation", "intersection-free", "covers every solver".
- "massive", "blazingly fast", "game-changer", and "10x" as a figure of speech. A measured number with a link
  to the benchmark is welcome, and a superlative is not.
- Filler that a shorter word replaces exactly: "in order to" is "to", "due to the fact that" is "because",
  "a variety of" is usually a number, and "Moreover" / "Furthermore" / "Additionally" at the head of a
  sentence is either "and" or a sign the paragraph needs reordering.
- Stacked hedges: "could potentially", "may sometimes", "can often help to". Each one cancels the last, so
  keep at most one.

"Robust" deserves its own note, because numerical robustness is a real and useful property, so say it
precisely. "The elliptic friction cone is more robust" is marketing; "the elliptic friction cone keeps resting
objects from creeping" is the fact a reader can act on.

### Register

Somebody reads these pages in five years with no idea who wrote them or what the thread was, so they carry no
in-jokes, no winks at the reader, and no emoji in prose or headings.

Let the results carry the excitement. Differentiable tactile sensors, gradients that flow through contact, and
thousands of environments on one GPU are interesting without help, so report the fact and the number and stop.
What we avoid is hype: a superlative the reader cannot verify ("world's fastest"), an adjective standing in for
a property ("robust", "powerful"), or an exclamation mark standing in for evidence.

Passages that speak to the community rather than to a task, such as the mission statement and the invitation to
contribute, are the project talking to a person. Keep them direct and candid: ✅ "It is early, and a small team
will not get everything right on a first release, so contributions of every kind are welcome." ❌ "Sorry for any
issues! We're working hard to improve."

### Worked example

The opening of the IPC coupler page, before:

> The IPC coupler resolves contact with Incremental Potential Contact, a barrier-based model built on the
> [libuipc](https://github.com/spiriMirror/libuipc) library. Where the legacy coupler applies impulses and
> the SAP coupler solves a semi-analytic contact problem, IPC advances every coupled body through a single
> smooth potential whose barrier term grows without bound as surfaces approach. The result is contact that
> stays intersection-free and stable even under large deformation, which is what makes it the right choice
> for cloth and heavily deforming soft bodies.
>
> Reach for IPC when accuracy and robustness matter more than speed: cloth with self-collision, FEM solids
> pressed hard against each other, or a gripper closing on a deformable object.

After:

> The IPC coupler resolves contact with Incremental Potential Contact, a barrier-based model built on the
> [libuipc](https://github.com/spiriMirror/libuipc) library. It advances every coupled body through a single
> smooth potential whose barrier term grows without bound as two surfaces approach, so contact under IPC
> stays intersection-free however hard you press two bodies together. IPC costs more per step than the legacy
> coupler, so legacy is the default and you select IPC per scene.
>
> Use it for cloth with self-collision, for FEM solids pressed hard against each other, and for a gripper
> closing on a deformable object. For mixed continuum scenes (MPM, SPH, PBD) or coarse rigid contact, stay on
> the legacy coupler; see the couplers overview for the full comparison.

The mechanism is stated once and made to carry its own consequence ("so contact under IPC stays…")
instead of being circled a second time. Defining IPC by what the other two couplers do is gone, and with it
the need to hold three models in your head to learn one. "Robustness" gives way to the property it stood in
for, the cost sits next to the benefit where a reader deciding between couplers needs it, and the
sentence that names the default also gives its reason.

### Rewrite rather than patch

Fixing a flagged phrase in place works when a page is basically sound. When a paragraph trips several of the
patterns above at once, and especially when its sentences all run to the same length, patching it produces
prose that reads as edited by machine, because that is what it is. Rewrite the paragraph from the fact it is
trying to convey. The same applies to your own edits: if a change does not alter what a sentence says or how it
reads, it is churn, so leave the original alone.

After an edit for readability, compare each sentence with the original. The subject, the conditions, and the cause of
each fact must be the same. "MPR needs only one query from a shape: its support function" and "MPR needs only one
query from a shape and its support function" differ by one word and state different algorithms.

For a fuller catalog of the machine-writing patterns this guide draws on, see
[avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing).

---

## 3. Page structure

Structure every page so a reader can find their answer without reading the whole thing. Assume they arrived from a search engine, landing in the middle.

**Lead with the answer, not the preamble.** The first paragraph states what the page covers and who it's for. The first code block should appear within a screen of the top. Do not open with history, motivation, or a tour of the section.

**Follow the inverted pyramid.** Most common case first, edge cases and configuration later, deep internals last. A reader should be able to stop reading as soon as their need is met.

**Each kind of page leads with one thing.**

| Page | Lead with | Then | Avoid |
|---|---|---|---|
| Landing page (section index) | What the section covers, in one or two sentences | Where a new reader should start | Restating the sidebar as prose, or as a "Table of contents" heading |
| Overview or concept | What the thing is, in one sentence | How the parts fit and why we designed it that way, with links to the proof | History before the definition |
| Tutorial | The complete program, or what the reader will have built by the end | A walkthrough in the order the code runs, the output to expect | Theory in the middle of a step |
| How-to | The task, named in the title | The shortest path, with requirements listed first | "Simply", "just", "easy" |
| API reference | What the class or function does and when to use it, in one line | The `<ApiObject>` tags, and a link to the guide page that shows it in use | Opinion, storytelling, and usage examples |

End every page on one clear next step for the reader, such as the page to read next under "See also".

**A task-oriented page (tutorial / how-to) follows this skeleton:**

```
# Title

One or two sentences: what you'll accomplish and the end result.

## Minimal working example      -> complete, runnable, copy-pasteable
## Walkthrough                  -> explain the example in the order it executes
## Variations / configuration   -> the next things a reader will want
## Notes and gotchas            -> admonitions for pitfalls
## See also                     -> links to related pages
```

**A reference page (a class or a sensor) follows this skeleton. Genesis's API Reference is generated from the source docstrings by `npm run apigen`, so the page stays thin and the docstring carries the parameters, returns, and behavior:**

```
# Name                    -> plain text, never wrapped in backticks (see below)

One sentence: what it is and when to use it, with a link to the How-to in the User Guide.

## Options                -> <ApiObject target="..." /> for the options class(es)
## <ObjectName>           -> <ApiObject target="..." members /> for the built object, under its own heading
## See also
```

**Page titles are plain text, never backticked.** The H1 becomes the sidebar and cross-reference label, so
`# Scene` and `# gs.morphs.Box`, not `` # `Scene` ``. Backticked titles make the navigation read unevenly; drop
the code formatting even when the title names a class or a `gs.*` symbol. (Inline code inside the body keeps its
backticks as normal.)

**The API Reference mirrors the code.** Its top-level sections correspond to `genesis` subpackages, so the reference tree and import paths line up: the `engine` section mirrors `genesis.engine` (scene, simulator, entities, materials, solvers, couplers, sensors, states), and `visualization`, `recording`, and `utilities` mirror `genesis.vis`, `genesis.recorders`, and `genesis.utils`. When you add a component, place its page where the code lives, not by theme. Utilities document individual symbols with one `<ApiObject>` each rather than a whole module, which would also surface internal helpers.

**Options come first, the built object below, each under its own heading.** Most components pair an options class the user configures (`RigidOptions`, `IMU`, `Rasterizer`) with the built object the engine constructs from it (`RigidSolver`, `IMUSensor`, the rasterizer backend). On a page that documents both, keep the options class co-located with its object (do not split options into a separate section), and give each its own `##` heading so the reader sees a clear boundary between what to set and what to call:

- **`## Options`** holds the options class(es). Name the heading for the specific class instead when the component takes several option bundles or the options are a minor part of it (e.g. `## Profiling options` on the Scene page, because a Scene is built from a large options bundle).
- **The built object gets its own heading** below Options, never an entry rendered flush under `## Options`. Use the object's class name (`## Simulator`, `## Viewer`) when the object is user-facing; use `## Implementation` when the runtime class is an internal backend fronted by the options as the public API (the renderers).
- **Catalog pages** that document several objects (the sensor pages) use one `##` heading per item, with the options class then the built object inside it; the signature boxes provide the separation, so no `## Options` sub-heading is needed there.

A configuration class that is itself the public API with no separate built object (morph, material, surface, texture) stands alone on its own page. An options class that configures a component with no page of its own (the base `Options`, and `ProfilingOptions`, since a scene has no separate profiler object) lives on the top-level `Options` page, which also indexes every co-located options class. Give an options class a page next to its component whenever one exists rather than leaving it on the hub (e.g. `KinematicOptions` sits with the KinematicSolver, `BaseCouplerOptions` on the Couplers page). This convention is explained for readers on the API Reference landing page.

**One page, one job.** If a page is teaching a concept, don't bury an API dump in it. If it's a reference, don't turn it into a tutorial. Link between them instead.

**Teach concepts; link the code.** A tutorial's job is to explain what a commented example file cannot: *why* each step exists, the mental model behind it, the conventions in play, and what goes wrong without it. Its job is *not* to narrate code line by line, because the reader can read code. Concretely:

- **The runnable example file is the single source of truth for the complete code.** Link it prominently (for example, `examples/tutorials/hello_genesis.py`). Never paste a long script in full, and never paste it *twice* (a walkthrough followed by the whole script at the bottom is the pattern to kill).
- **Pull short excerpts into the page, one per teaching point.** An excerpt anchors an explanation; it does not reproduce the file. If an excerpt has nothing to teach, cut it.
- **Comments say _what_; prose says _why_.** Don't write prose that restates the next line of code ("`scene.build()` builds the scene"). Explain the reason, the trade-off, or the gotcha instead.
- A short, self-contained script (under ~15 lines) may be shown once in full as the minimal working example. Put it directly under the title, before any explanation: "Here is a complete Genesis World program:", the code, then "This tutorial walks through each step." Anything longer is excerpted, with the full file linked.

**User Guide vs API Reference: one home per fact.** The two top-level sections have different jobs, and no fact should live in both.

- **The API Reference is information-oriented and generated from the source docstrings** (`<ApiObject>` tags in `api-src/`, which `npm run apigen` expands); its structure mirrors the code. A reference page carries a one-line "what and when," the tags, and a link to the How-to in the User Guide. It hosts no usage examples; those live in the guide, never duplicated here. The docstring *is* the reference.
- **The User Guide is task- and understanding-oriented:** the mental model, when to use a feature, how APIs combine, sensible values for a use case, and the gotchas, anchored by curated runnable examples.
- **One home per fact.** Every parameter's type, default, and meaning lives once, in the source docstring the reference renders. Neither the guide nor a reference page's hand-written prose restates the full parameter or return list; they link to it with an `api:` link or a page link. Naming the few parameters a task needs, in a teaching example, is fine; reproducing the reference table is not. A compact table that helps a reader *choose between* sensors is navigation, not a restatement, and is welcome.
- **Fix facts at the docstring.** Then the reference updates itself, and the guide keeps no version-fragile specifics that rot silently. If you find either side reproducing the reference, delete it and link.

**Keep paragraphs to three or four sentences.** A paragraph makes one point; when it starts making a second, start a new one. Material that is really a set of parallel items belongs in a list, a table, or numbered steps instead, though see §2 on not turning a whole page into bullets.

---

## 4. Language and mechanics

**Active voice, present tense.** "Genesis World compiles the kernels on the first build," not "the kernels will be compiled." Describe what the software *does*, as a fact about the present.

**One idea per sentence, and no nesting.** A parenthetical inside a parenthetical, or a third subordinate clause, is a sentence that wants to be two. Splitting is not the same as chopping: keep the word that names the relationship between the halves ("because", "so", "therefore"). See §2 on rhythm.

**Put the condition or the purpose before the action.** The reader then knows whether the sentence applies before they act on it. ✅ "To see where the explicit integration diverges, lengthen the substep." ❌ "Lengthen the substep to see where the explicit integration diverges." ✅ "When the support point is ambiguous, GJK perturbs the query."

**Write out the words that a fluent reader would fill in.** A reader with English as a second language, and a translator, should not have to restore them.

- **Relative clauses:** "the short form of a UID, which is its first 7 characters", not "the short form of a UID, its first 7 characters".
- **Repeated verbs:** "[Coupling](…) explains how to choose a coupler. [Differentiable simulation](…) explains how gradients flow back", not "…and [Differentiable simulation](…) how gradients flow back".
- **Nouns instead of ambiguous pronouns:** "Pass `name` to choose the name", not "Pass `name` to choose it".
- **Objects of verbs:** "raises an error", not "raises".

**Procedures take inspiration from Simplified Technical English.** We borrow selected rules from [ASD-STE100](https://www.asd-ste100.org/) to make sequences easier to follow with a terminal open. A procedure is any sequence the reader performs in order: installing, configuring a scene step by step, running a training script.

- Write the steps as a numbered list, with one instruction per step.
- Keep each instruction short and focused on one action. Put lengthy explanations before the list or after the instruction, while keeping a brief reason attached when it helps.
- Put a warning or caution *before* the step it applies to, never after. A reader who has already run the command cannot act on a warning below it.
- Start each step with the verb, and give the step its object: "Install PyTorch", not "Next, PyTorch should be installed".

Keep sentences short, because many readers are not native English speakers. A longer sentence is right only when a "because" or "so" connects the reason to the claim (see §2 on rhythm). We do not use the STE dictionary, since our technical names (raycasting, rendering, hibernation) are not in it.

**Use consistent technical terms.** Give each technical term the same meaning across pages, and use the settled term for each concept. "Body" means a rigid body in the physics sense and never an entity, "environment" is never a "world" or an "instance", and "build" never means "compile". §6 lists the settled terms and the words they replace.

**Prefer a single verb to a phrasal verb.** "Configure" over "set up", "enable" over "turn on", "start" over "spin up", "remove" over "get rid of". A phrasal verb often has several meanings, and readers who learned English as a second language parse the single verb faster. Keep the phrasal verb when it is the API name (`set_up_*`) or when no single verb says the same thing.

**Define a term once, then reuse it exactly.** Don't alternate between "degree of freedom", "dof", and "motor" for the same thing. Introduce the term, bold it on first use, then use it consistently. (See §6 for the terms we've standardized.)

**Prefer concrete over abstract.** "Returns a tensor of shape `(n_envs, 3)`" beats "returns the relevant data."

**Spell out an acronym on first use in each file**, with the acronym in parentheses: "Incremental Potential Contact (IPC)". This includes solver names, algorithms, and file formats: "Unified Robot Description Format (URDF)". Expand it once, then write the acronym alone. Choose "a" or "an" by how the acronym is spoken: "an MPM fluid", "a URDF file".

**Turn a series into a list when the reader compares, checks, or chooses among its items**, such as prerequisites, backends, phases, or the parts of a file. Keep a series inline when its items are only examples or qualifiers: "a collision primitive, such as a box or a sphere".

- Introduce the list with a complete clause and a colon. Text that follows from the whole list goes in a paragraph after it.
- Make the items parallel. Each item must be true when read with the introduction alone, so never split one clause across two items.
- Start each item with a capital letter. End it with a full stop only when it is a complete sentence.
- Write no blank line between items, and no comma or "and" at the end of an item.
- Do not make a list of one item.
- Use a numbered list only for steps performed in order. An alternative to a step belongs inside that step, not in the next number.

**Link text says where it goes.** ✅ "See the [installation guide](…)." ❌ "Click [here](…)."

**Numbers, units, and symbols:**
- Give a performance figure with its unit and how it was measured, and link the benchmark or script.
- Always state units. "9.81 m/s²", "0.01 s", "0.5 m". A bare number is a bug report waiting to happen.
- Use the actual symbol or identifier in code font: `dt`, `max_range`, `n_envs`.
- Write "10–80×" with an en dash and a real multiplication sign, not "10~80x". (Better: avoid the range and cite a benchmark.)
- Arrows follow the context: `→` in prose and in a mapping like `(X, Y, Z) → (X, -Z, Y)`, and ASCII `->` inside code and code comments.

**Capitalization:**
- Sentence case for in-page content headings: "Reading sensor data", not "Reading Sensor Data". Navigation and section titles are the one exception (Title Case); see §7.
- Start the text of a table cell with a capital letter, unless it starts with a code identifier.
- Code identifiers keep their real casing: `Scene`, `add_entity`, `gs.cpu`.

**Oxford comma. American spelling.** ("color", "behavior", "modeling").

**Spell out "and"; don't use the ampersand (`&`).** In headings, sidebar labels, and running prose, write "and". The ampersand reads as shorthand, sorts and searches inconsistently, and clashes with the calm, spelled-out voice. (It is fine inside code, where `&` is an operator.)

- ✅ "Sensors and perception", "Theory and modeling"
- ❌ "Sensors & perception", "Theory & Modeling"

**Minimize em dashes; default to a colon, comma, or full stop.** Try a colon (to introduce or expand), a comma (for a light pause), or a new sentence first: one of those is almost always cleaner and more scannable. At most one em dash per paragraph, and only for a genuine aside. When a phrase introduces or defines what follows, the punctuation you want is a colon. (An en dash in a number range like "10–80×" is a different character and is fine.)

**Removing an em dash means restructuring the sentence, not swapping in a comma.** A dashed list dropped into commas turns into soup the reader has to parse twice: "Almost everything you put in a scene, a robot, a rigid object, a static mesh, comes from an asset file." Lead with the examples and follow with a colon, or move the list after the claim. ✅ "A robot, a rigid object, a static piece of scenery: almost everything you put in a scene comes from an asset file."

**Use a colon to introduce a list, a definition, or an example, not to join two complete sentences.** ✅ "Forward dynamics is the first layer of a rigid substep. It places the links and builds the mass matrix." ❌ "Forward dynamics is the first layer of a rigid substep: it places the links and builds the mass matrix."

**Definition-style list items lead with a bold term and a colon.** Write `- **Simulation interface:** the user-facing API for …`, with the description as a normal clause after the colon. Do not separate the term from its description with an em dash.

**A bold label followed by full sentences keeps its full stop.** The colon form is for a definition, where what follows is a noun phrase or a clause. Where the item is a label on one or more complete sentences, write `- **Performance mode.** With `performance_mode=True`, …`, because forcing a colon there produces a sentence that starts in lower case.

---

## 5. Code examples

Code is the most-read, most-copied, most-trusted part of any page. Hold it to the highest standard.

**Every example must be runnable and correct.** No pseudo-code passed off as real. If an example is a fragment, mark clearly what's omitted:

```python
# ... scene and robot setup as above ...
force = contact_sensor.read()
```

**Minimal first, complete later.** The opening example should contain the fewest lines that demonstrate the point, with nothing decorative. Introduce configuration and options only once the core idea has landed.

**Prefer excerpts from the real example file over hand-typed snippets.** Code copied from a tested example in `examples/` stays correct; hand-typed code drifts out of sync with the API and rots silently. When you show an excerpt, copy it from the file you link as the source of truth (see §3). Name the file as the title of the block, ` ```python title="examples/tutorials/hello_genesis.py" `: `npm run check` then fails on a line of the block that the file at the pinned commit does not hold, and a `# ...` line marks what the excerpt leaves out. A block that is not a verbatim excerpt carries no such title and does not present itself as one.

**Follow the same conventions as the codebase itself:**
- Tag every fenced block with a language: ` ```python `, ` ```bash `. Never leave a block untagged, and never write ` ```Python ` with a capital P: the label is lowercase.
- Format Python as `black` would. **Do not space-align keyword arguments.** Align-by-column drifts out of alignment on the next edit and violates PEP 8.

  ✅
  ```python
  franka = scene.add_entity(
      gs.morphs.MJCF(
          file="xml/franka_emika_panda/panda.xml",
          pos=(0, 0, 0),
          euler=(0, 0, 90),
      ),
  )
  ```
  ❌
  ```python
  franka = scene.add_entity(
      gs.morphs.MJCF(
          file  = 'xml/franka_emika_panda/panda.xml',
          pos   = (0, 0, 0),
          euler = (0, 0, 90),
      ),
  )
  ```
- Use double quotes for strings, matching the codebase.
- Put one shell command per ` ```bash ` block, so the reader can copy and run it.

**Comment only what the code cannot say.** A comment explains *why*, or annotates a non-obvious value: units, conventions, tensor shapes. Never narrate what the line plainly says.

- ✅ `euler=(0, 0, 90),  # extrinsic x-y-z, degrees`
- ✅ `distances = sensor.read()  # shape ([n_envs,] n_probes)`
- ❌ `scene.build()  # build the scene`

**Show representative output when it aids understanding**, as a comment or a separate block, but only if it's real. Never invent output.

**Prefer `gs.gpu` / `gs.cpu` choices that match the tutorial's intent** and explain the choice once, rather than silently switching backends between examples.

---

## 6. Terminology and naming

Consistency here is what makes the docs read as one voice. These are settled; use them exactly.

**The product is "Genesis World."** Use the full name on first mention in a page and in any heading or introduction. After first mention, "Genesis World" may be shortened to "Genesis" within running prose where there's no ambiguity, but never invent other short forms. Do not write "Genesis World" in every sentence of a paragraph; it reads as keyword stuffing. Rewrite to use "it" or restructure.

- ✅ "Genesis World uses just-in-time compilation. The first build is therefore slower than subsequent runs, because it compiles GPU kernels on the fly."
- ❌ "Genesis World uses JIT. Genesis World compiles kernels on the fly, so Genesis World's first build is slow."

**Standardized terms** (define on first use, then reuse verbatim):

| Use this | Not this | Notes |
|---|---|---|
| degree of freedom / **dof** | motor, axis | Bold `dof` on first use; lowercase in prose, `dof` in code. |
| entity | object, body (when meaning a `gs.Entity`) | Reserve "rigid body" for the physics sense. |
| morph | shape, geometry (when meaning a `gs.morphs.*`) | |
| environment / **env** | world, instance (in the parallel-sim sense) | `n_envs` in code. |
| build (the scene) | compile, initialize | `scene.build()`. |
| step (the simulation) | tick, advance, update | `scene.step()`. |
| viewer | GUI, window | The interactive window. |
| renderer / camera sensor | — | Rendering happens through camera sensors. |

**Product and component names** are proper nouns: **Nyx** (renderer), **Quadrants** (compiler), **GENE-26.5**, **Eno**. Spell them exactly, capitalize and link them on first mention per page, and put no adjective in front of them.

---

## 7. Formatting and MDX conventions

We build with Docusaurus, and every page is MDX (`.mdx`), so that any page can hold a figure. In MDX a bare `{` or `<` in prose starts an expression or a tag: write it inside code, or escape it as `\{` and `&lt;`. Use the following, and only the following, so pages render consistently.

**Headings**
- **A heading is a label for what the section holds, never a question.** `Feedback`, not "Have feedback for us?".
- One `#` H1 per page, matching the page's job. **No emoji in headings.** They break scannability, sorting, and search, and read as decoration.
- **Content headings use sentence case; navigation labels use Title Case.** Every heading inside a page is sentence case. The exception is navigation: the navbar sections and the sidebar category labels (`_category_.json`) are Title Case, because they read as proper section names rather than page content.
- **Don't start a page or section title with an article.** Name the subject directly: `Sensor pipeline`, not "The sensor pipeline". A leading "The"/"A"/"An" adds nothing to a title, sorts and scans worse, and pushes the real word right.
- **Spell out "and" in headings and sidebar labels, never `&`** (see §4).
- Don't skip levels (no H2 → H4). The table of contents lists H2 and H3. A link to a heading uses its generated slug, or an explicit id written `## Heading {/* #my-id */}`.

**Cross-references.** Link pages by their file path, relative to the page you are writing, extension included: `[Scene](../api/engine/scene.mdx)`. Docusaurus resolves the path and fails the build when the file moves without its links.
- **Link an API symbol with `api:` and its name:** `` [`gs.Scene`](api:genesis.engine.scene.Scene) ``, or a member, `` [`build()`](api:genesis.engine.scene.Scene.build) ``. A public `gs.*` name works as well as the qualified name. The link resolves at build time against the symbol table `npm run apigen` writes, and an unknown name fails the build. Inline code that names exactly one API object, such as `` `scene.build()` `` or `` `gs.morphs.URDF` ``, links to it without an `api:` link, as does the `code` line of a diagram box. Write the `api:` link when the name is ambiguous, such as `` `Elastic` ``, which three solvers define.
- **Link the first mention of each API symbol per guide page.** Show the full public name in code font and leave later repeats as plain inline code. Do not link inside code blocks, and do not link backend constants or enum values (`gs.gpu`, `gs.constraint_solver.Newton`) that are documented as prose.
- Use a plain Markdown link `[text](https://…)` only for **external** URLs, and for files in the genesis-world repository.

**Admonitions:** use the Docusaurus fences and reserve each type for its meaning:
```markdown
:::note
Supplementary context the reader can skip without breaking anything.
:::

:::warning
Something that will cause data loss, crashes, or wrong results if ignored.
:::

:::tip
A shortcut or best practice.
:::
```
Don't overuse them: if half the page is boxed, nothing stands out. One idea per admonition; give it a purpose, not a decoration.

**Media (images and video)**
- Store assets under `static/media/` and reference them by their site path, `/media/images/teaser.png`. Do not link to raw GitHub URLs or personal forks.
- Use `<Figure src="..." alt="...">` for an image, with an optional caption as its children, and `<Video src="..." label="..." />` for a clip. Every image needs alt text and every clip a label describing what it shows.
- Encode video as H.264 MP4, at most 1280 px wide, without audio, and commit a poster frame next to it with the same name and a `.jpg` extension. Never commit a GIF: convert it to a video.

**Interactive figures** are React components under `src/components/visual/`, each registered in `src/components/index.ts` so that a page uses it without an import. A figure takes the facts it shows from a data file: `src/data/engine-facts.json`, which `npm run apigen` reads from the genesis-world source, or a JSON file of its own under `src/data/` that `npm run check` validates. §10 says when to write one.

**Tables** are the right tool for comparing options, listing return types/shapes, or mapping names to meanings (see the sensor overview table). Prefer a table over a bulleted list when every item shares the same handful of attributes.

---

## 8. Conventions the docs must always honor

These are project-wide facts. State them the same way everywhere, and never contradict them.

**Tensor shapes.** Document every returned tensor's shape, using the batched-optional notation the codebase already uses: the leading batch dim is shown in brackets.
```
distances  # shape ([n_envs,] n_probes)
points     # shape ([n_envs,] n_probes, 3)
```
The `[n_envs,]` bracket means "present when the scene is built with multiple environments, absent otherwise." Use this notation consistently; don't reinvent it per page.

**Coordinate system.** Right-handed, **Z-up**. Gravity is `-Z`, default magnitude 9.81 m/s². State this rather than assuming it.

**Quaternions.** `(w, x, y, z)`, scalar-first (Hamilton). Say so wherever a quaternion appears in an example.

**Rotations / Euler angles.** Extrinsic x-y-z, in degrees, following SciPy's convention. Annotate in code comments where used.

**Units.** SI throughout: meters, seconds, radians (except Euler inputs noted above), kilograms. Always label them.

---

## 9. Pre-merge checklist

Before opening a docs PR, confirm:

- [ ] Every code block runs against the pinned genesis-world commit, and I've run it.
- [ ] Procedures use short, numbered instructions, one action each, with warnings before the step they apply to.
- [ ] Technical terms match §6 and keep the same meaning across pages.
- [ ] Every fenced block is tagged with a lowercase language (`python`, `bash`, …).
- [ ] No space-aligned keyword arguments; Python is `black`-clean.
- [ ] The page leads with what it's for and a runnable example within one screen.
- [ ] No parameter, type, default, or return fact is re-typed from the API Reference (the source docstring); the guide and reference-page prose link to it instead.
- [ ] In-page headings are sentence case with no emoji; navigation labels (navbar sections, sidebar categories) are Title Case.
- [ ] No page or section title begins with an article ("The", "A", "An").
- [ ] Terminology matches §6, and the product is "Genesis World" without keyword stuffing.
- [ ] No marketing superlatives; every capability claim is one the reader can verify.
- [ ] Headings, titles, and captions spell out "and", with no ampersands (`&`).
- [ ] Internal links are relative file links or `api:` links; no hard-coded links to our own site.
- [ ] Tensor shapes, coordinate frame, quaternion order, and units are stated where relevant.
- [ ] Alt text on every image and a label on every video; assets live under `static/media/`.
- [ ] The page leads with a visual where §10 asks for one.
- [ ] `npm run build` passes: it fails on a broken link, a broken anchor, or an unknown `api:` symbol.
- [ ] Procedure steps lead with the verb, "you" addresses the reader elsewhere, and every imperative replaces an instruction rather than a statement of fact.
- [ ] Every passive whose actor matters to the reader is active.
- [ ] "Genesis World" is the subject of conventions and defaults, and "we" appears only in recommendations and invitations.
- [ ] Each acronym is spelled out once, on first use.
- [ ] Every list has a complete introduction, parallel items, and more than one item.
- [ ] Each edit for readability keeps the subject, the conditions, and the cause of every fact.
- [ ] Each non-obvious instruction carries its reason, no fact appears twice, and every section still opens on its thesis.
- [ ] No paragraph is a stack of five-word sentences; related facts connect with "because", "so", "therefore".
- [ ] Every bulleted section earned its bullets, and the page is not three lists in a row.
- [ ] No banned word or phrase from §2, and every adjective is a verifiable property.
- [ ] Claims state what is, each negation is load-bearing, and every claim about the engine is one I checked against the source.
- [ ] No slogan headings, rhetorical setup, or trailing pitch clause.
- [ ] No in-jokes, emoji, or exclamation marks, and no heading is a question.
- [ ] The first sentence says what the page is or what changed.
- [ ] Every claim is backed by a number, a link, or code that runs.
- [ ] Limitations and breaking changes are stated plainly, with the tracking issue linked.
- [ ] The page ends on one clear next step for the reader.
- [ ] Every edit changes what a sentence says or how it reads; nothing is a synonym swap.
- [ ] I read the page top to bottom, deleted every sentence that didn't help the reader act, and shortened every sentence that could be shorter without losing meaning.

**Pull request and commit titles say what changed.** ✅ "Add feedback links to User Guide landing page." ❌ "Update User Guide." The description says why, and how you checked that the docs build.

---

## 10. Visual-first

A reader understands a mechanism faster from a picture of it than from a paragraph about it, and remembers it longer. Lead with the picture, then explain it.

- **A Concepts page opens with a diagram or an interactive figure** of the mechanism it explains, before the first long paragraph.
- **A Guide page opens with the result**: a video, a figure or a plot of what the reader will build, above the minimal example.
- **A diagram shows the real mechanism.** Every box is something in the code, every arrow something that happens, and each element links to its API entry or the page that explains it. A decorative diagram is worse than none.
- **Make a figure interactive when the reader would otherwise have to imagine a change**: a gain, an angle, a selection of environments. A slider that shows the consequence replaces a paragraph of "if you increase X, then Y".
- **State every fact in the text as well.** A figure illustrates the prose and never carries a fact alone, since search, screen readers and translations read the text. The sentence is the home of the fact (§3): a figure that shows it either reads it from `src/data/engine-facts.json`, which the text then links or names, or follows the sentence, with a comment in the component naming the page that holds it.
- **Keep figures honest and accessible.** Derive every number a figure shows from the same model as the code, give it a static rendering before JavaScript loads, honor `prefers-reduced-motion`, and label it for screen readers.
- **Draw a flow whose interaction is following its arrows** (a decision tree, a pipeline, an architecture) as a diagram spec: a JSON file under `src/data/diagrams/` that places every box by hand and labels it in each locale, which a page shows with `<Diagram id="..." />`. Hovering or focusing a box highlights its arrows and the boxes they connect. The types in `src/components/diagram/layout.ts` document the format. Keep it within 720 px wide and about 560 px tall, unless it is the main content of its page, with labels of a few words, secondary text in `detail`, API names in `code`, and one direction of flow. Give a box an `href` with the route of a page, such as `/guides/assets/loading-assets/`, to make it open that page. Check it with `node scripts/diagram-preview.mjs <id>`, which renders it to PNG and flags text that overflows its box, overlapping boxes and missing translations.

---

## 11. Translations

English is the source. The site also ships Simplified Chinese (`zh-Hans`), Japanese (`ja`), Korean (`ko`) and French (`fr`), translated from the English pages. The translations are best-effort: no maintainer owns a locale, and where a translation is out of date the published site shows the English text instead.

- A translated page lives in `i18n/<locale>/docusaurus-plugin-content-docs/current/`, at the path of its English page. A page with no translation falls back to English.
- Translate prose, headings, captions, and the text props of components (`alt`, `label`). Keep code, identifiers, links, `api:` names, and every other component prop exactly as they are in the English page.
- Follow the guide of the language, `scripts/i18n/guide.<locale>.md`, and use the terms of its glossary, `scripts/i18n/glossary.<locale>.yaml`. Translate common words, including those that name Genesis World objects (scene, solver, sensor, camera, viewer), with the rendering the glossary gives. Keep specialist terms that have no established word in the language (geom, morph, taxel) in English, listed under `keep`, since a transliteration reads worse than the English. Give the English in parentheses at the first use on a page of each term the glossary lists under `specialist`, and none after the other terms. API names stay as code.
- A translated heading carries the id of its English heading, written `{/* #english-slug */}`, so that links to an English anchor resolve in every locale. `node scripts/i18n/heading-ids.mjs <pages>` adds them.
- Every translated page records the hash of the English page it was translated from in its front matter, as `source_hash`. `node scripts/i18n/status.mjs --hash <page>` prints it.
- The API reference stays in English in every locale, its sidebar labels included, since it is generated from the docstrings and its labels name API classes.
- A text of a data file in `src/data/` that a figure shows, such as a gallery title, holds one entry per locale (`{"en": ..., "zh-Hans": ..., "ja": ...}`), and a locale it lacks shows the English one.
- UI strings in components go through `translate()` or `<Translate>`, and authors add English messages to `i18n/en/code.json` and translations to `i18n/<locale>/code.json`. Each translated string records the hash of its English message in its `description`, as `source_hash: <hash>`, which `node scripts/i18n/status.mjs --hash-message "<English message>"` prints.

To bring a locale up to date:

1. Run `npm run i18n-status -- --missing`. It lists the pages and the UI strings with no translation, and the stale ones, whose English text changed since they were translated.
2. Translate each listed page from its English page, following the rules above. A model can draft it from this section and the glossary, and a reader of the language reviews it.
3. Run `node scripts/i18n/heading-ids.mjs <the translated pages>`, and record each page's `source_hash`.
4. Translate the missing UI strings in `i18n/<locale>/code.json` from the English catalog, and record each one's `source_hash`.
5. Run `npm run i18n-status` again: it reports every page and string current.
