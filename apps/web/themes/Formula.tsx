import katex from "katex";
import "katex/dist/katex.min.css";
import { program } from "./program";
const expressions = program.maths.items.map((item) =>
  katex.renderToString(item[2], { trust: false, throwOnError: false }),
);
export default function Formula({ index }: { index: number }) {
  return <span className="formula" dangerouslySetInnerHTML={{ __html: expressions[index] }} />;
}
