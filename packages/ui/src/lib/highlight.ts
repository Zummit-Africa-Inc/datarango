import { refractor } from "refractor/core";
import bash from "refractor/bash";
import css from "refractor/css";
import diff from "refractor/diff";
import java from "refractor/java";
import javascript from "refractor/javascript";
import json from "refractor/json";
import jsx from "refractor/jsx";
import julia from "refractor/julia";
import markdown from "refractor/markdown";
import markup from "refractor/markup";
import python from "refractor/python";
import r from "refractor/r";
import scala from "refractor/scala";
import sql from "refractor/sql";
import tsx from "refractor/tsx";
import typescript from "refractor/typescript";
import yaml from "refractor/yaml";

/** What Prism found: plain text, or a part with its token classes. */
export type CodePart = string | { className: string; parts: CodePart[] };

for (const syntax of [
  bash,
  css,
  diff,
  java,
  javascript,
  json,
  jsx,
  julia,
  markdown,
  markup,
  python,
  r,
  scala,
  sql,
  tsx,
  typescript,
  yaml,
])
  refractor.register(syntax);

/** Names people and models write that Prism doesn't know. */
const ALIASES: Record<string, string> = {
  python3: "python",
  ipython: "python",
  postgres: "sql",
  postgresql: "sql",
  mysql: "sql",
  sqlite: "sql",
  duckdb: "sql",
  zsh: "bash",
  console: "bash",
};

type Node = ReturnType<typeof refractor.highlight>["children"][number];

const toParts = (nodes: Node[]): CodePart[] =>
  nodes.flatMap((node): CodePart[] => {
    if (node.type === "text") return [node.value];
    if (node.type !== "element") return [];
    const name = node.properties.className;
    return [
      {
        className: Array.isArray(name) ? name.join(" ") : "",
        parts: toParts(node.children as Node[]),
      },
    ];
  });

/** Code split into coloured parts. A language Prism doesn't have here stays plain. */
export const highlight = (code: string, language: string): CodePart[] => {
  const name = ALIASES[language.toLowerCase()] ?? language.toLowerCase();
  return refractor.registered(name) ? toParts(refractor.highlight(code, name).children) : [code];
};
