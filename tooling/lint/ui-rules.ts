import type { Node, Rule } from "./ast.ts";
import {
  classProblems,
  hasAiVocabulary,
  hasRawColor,
  hasDash,
  hasSemicolon,
  hasTrailingArrow,
  isGenericLabel,
  uiMessages,
  type UiProblem,
} from "./ui-patterns.ts";

function isObjectKey(node: Node) {
  const parent = (node as { parent?: Node }).parent;
  return parent?.type === "Property" && parent.key === node;
}

function textOf(node: Node): string | undefined {
  if (node.type === "Literal") return typeof node.value === "string" ? node.value : undefined;
  if (node.type === "TemplateElement") return node.value.cooked ?? node.value.raw;
  if (node.type === "JSXText") return node.value;
}

function textRule(test: (text: string) => boolean, problem: UiProblem): Rule {
  return {
    create(context) {
      const check = (node: Node) => {
        const text = textOf(node);
        if (text === undefined || isObjectKey(node) || !test(text)) return;
        context.report({ node, message: uiMessages[problem] });
      };
      return { Literal: check, TemplateElement: check, JSXText: check };
    },
  };
}

const colorProp = /colou?r$/i;

const noRawColors: Rule = {
  create(context) {
    const text = textRule(hasRawColor, "rawColors").create?.(context) ?? {};
    return {
      ...text,
      JSXAttribute(node) {
        const name = node.name.type === "JSXIdentifier" ? node.name.name : undefined;
        const value = node.value?.type === "Literal" ? node.value.value : undefined;
        if (!name || !colorProp.test(name) || typeof value !== "string" || hasRawColor(value))
          return;
        context.report({ node, message: uiMessages.rawColors });
      },
    };
  },
};

function jsxName(node: Node) {
  return node.type === "JSXIdentifier" ? node.name : undefined;
}

const iconButtons: Rule = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        const name = jsxName(node.name);
        const iconSized =
          name === "Button" &&
          node.attributes.some(
            (attribute) =>
              attribute.type === "JSXAttribute" &&
              jsxName(attribute.name) === "size" &&
              attribute.value?.type === "Literal" &&
              typeof attribute.value.value === "string" &&
              attribute.value.value.startsWith("icon"),
          );
        if (iconSized || name === "SidebarTrigger")
          context.report({ node, message: uiMessages.iconButtons });
      },
    };
  },
};

function classRule(problem: UiProblem): Rule {
  return textRule((text) => classProblems(text).includes(problem), problem);
}

export default {
  meta: { name: "ui-rules" },
  rules: {
    "no-dashes": textRule(hasDash, "dashes"),
    "no-semicolons": textRule(hasSemicolon, "semicolons"),
    "no-generic-labels": textRule(isGenericLabel, "genericLabels"),
    "no-ai-vocabulary": textRule(hasAiVocabulary, "aiVocabulary"),
    "no-label-arrows": textRule(hasTrailingArrow, "labelArrows"),
    "no-eyebrows": classRule("eyebrows"),
    "no-pulse": classRule("pulse"),
    "no-edge-stripes": classRule("edgeStripes"),
    "no-raw-colors": noRawColors,
    "icon-buttons": iconButtons,
  },
};
