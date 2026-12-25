import type { Node, Rule } from "./ast.ts";
import {
  classProblems,
  hasAiVocabulary,
  hasCurlyApostrophe,
  hasRawColor,
  hasDash,
  hasMiddleDot,
  hasSemicolon,
  opensTitle,
  hasTrailingArrow,
  isGenericLabel,
  uiMessages,
  type UiProblem,
  withoutTitles,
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

const cancelText = /^\s*(?:cancel|cancelar)\s*$/i;
const cancelKey = /(?:^|\.)cancel$/;

function isCancelLabel(node: Node) {
  if (node.type === "JSXText") return cancelText.test(node.value);
  if (node.type === "Literal") return typeof node.value === "string" && cancelText.test(node.value);
  if (node.type !== "JSXExpressionContainer" || node.expression.type !== "CallExpression")
    return false;
  const [key] = node.expression.arguments;
  return key?.type === "Literal" && typeof key.value === "string" && cancelKey.test(key.value);
}

function insideElement(node: Node, names: readonly string[]) {
  for (let parent = (node as { parent?: Node }).parent; parent;) {
    if (parent.type === "JSXElement" && names.includes(jsxName(parent.openingElement.name) ?? ""))
      return true;
    parent = (parent as { parent?: Node }).parent;
  }
  return false;
}

// The browser tab title keeps "Privacy · Tastik" (the owner, 9 Dec), so the
// dot passes where the document title is set and fails everywhere it renders.
function pageText(node: Node, text: string) {
  if (insideElement(node, ["title"])) return "";
  const parent = (node as { parent?: Node }).parent;
  if (node.type === "TemplateElement" && parent?.type === "TemplateLiteral") {
    const before = parent.quasis.slice(0, parent.quasis.indexOf(node));
    if (opensTitle(before.map((quasi) => quasi.value.raw).join("")))
      text = /<\/title/i.test(text) ? text.slice(text.search(/<\/title/i)) : "";
  }
  return withoutTitles(text);
}

const middleDots: Rule = {
  create(context) {
    const check = (node: Node) => {
      const text = textOf(node);
      if (text === undefined || isObjectKey(node) || !hasMiddleDot(pageText(node, text))) return;
      context.report({ node, message: uiMessages.middleDots });
    };
    return { Literal: check, TemplateElement: check, JSXText: check };
  },
};

const closedByTheirX = ["DialogFooter", "Sheet"];

const dialogCancel: Rule = {
  create(context) {
    const check = (node: Node) => {
      const parent = (node as { parent?: Node }).parent;
      if (
        parent?.type !== "JSXElement" ||
        !isCancelLabel(node) ||
        !insideElement(node, closedByTheirX)
      )
        return;
      context.report({ node, message: uiMessages.dialogCancel });
    };
    return {
      JSXText: check,
      JSXExpressionContainer: check,
      JSXAttribute(node) {
        if (jsxName(node.name) !== "label" || !node.value || !isCancelLabel(node.value)) return;
        if (!insideElement(node, closedByTheirX)) return;
        context.report({ node, message: uiMessages.dialogCancel });
      },
    };
  },
};

const formElements = ["FormScreen", "Sheet"];

const formAutoFocus: Rule = {
  create(context) {
    const focused: Node[] = [];
    let rendersForm = false;
    return {
      JSXOpeningElement(node) {
        if (formElements.includes(jsxName(node.name) ?? "")) rendersForm = true;
      },
      JSXAttribute(node) {
        if (jsxName(node.name) === "autoFocus") focused.push(node);
      },
      "Program:exit"() {
        if (!rendersForm) return;
        for (const node of focused) context.report({ node, message: uiMessages.formAutoFocus });
      },
    };
  },
};

const pill = /(?:^|\s)rounded-full(?:\s|$)/;

function classTexts(node: Node): string[] {
  if (node.type === "Literal") return typeof node.value === "string" ? [node.value] : [];
  if (node.type === "JSXExpressionContainer") return classTexts(node.expression);
  if (node.type === "TemplateLiteral") return node.quasis.map((quasi: Node) => textOf(quasi) ?? "");
  return [];
}

const pillControls: Rule = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (jsxName(node.name) !== "Pressable") return;
        for (const attribute of node.attributes) {
          if (attribute.type !== "JSXAttribute" || jsxName(attribute.name) !== "className")
            continue;
          const value = attribute.value;
          if (value && classTexts(value).some((text) => pill.test(text)))
            context.report({ node: attribute, message: uiMessages.pillControls });
        }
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
    "no-curly-apostrophes": textRule(hasCurlyApostrophe, "curlyApostrophes"),
    "no-middle-dots": middleDots,
    "no-generic-labels": textRule(isGenericLabel, "genericLabels"),
    "no-ai-vocabulary": textRule(hasAiVocabulary, "aiVocabulary"),
    "no-label-arrows": textRule(hasTrailingArrow, "labelArrows"),
    "no-eyebrows": classRule("eyebrows"),
    "no-pulse": classRule("pulse"),
    "no-edge-stripes": classRule("edgeStripes"),
    "no-raw-colors": noRawColors,
    "icon-buttons": iconButtons,
    "no-dialog-cancel": dialogCancel,
    "no-form-autofocus": formAutoFocus,
    "no-pill-controls": pillControls,
  },
};
