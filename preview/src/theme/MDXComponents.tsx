import MDXComponents from "@theme-original/MDXComponents";
import contentComponents from "@site/src/components";
import Diagram from "@site/src/runtime/Diagram";
import { ApiEntry, ApiAttributes } from "@site/src/runtime/Api";
import { Figure, Video } from "@site/src/runtime/Media";
export default { ...MDXComponents, ...contentComponents, Diagram, ApiEntry, ApiAttributes, Figure, Video };
