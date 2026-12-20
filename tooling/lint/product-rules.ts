import { isUnshadowed, memberName, nodeName, type Node, type Rule } from "./ast.ts";
import { noHooklessUseFunction, noManualMemo } from "./react-rules.ts";

const typeReference = /^\/\s*<reference\s+(?:types|lib|path)=["'][^"']+["']\s*\/\s*>\s*$/;
const jsdocTypeTag = /^@(?:(?:param|typedef)\s+\{.+\}\s+\S+|(?:returns|satisfies|type)\s+\{.+\})$/;

const noSourceComments = {
  create(context) {
    const javascript = /\.[cm]?jsx?$/.test(context.filename);
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === "Shebang") continue;
          if (comment.type === "Line" && !javascript && typeReference.test(comment.value)) continue;
          if (javascript && comment.type === "Block" && comment.value.startsWith("*")) {
            const tags = comment.value
              .split("\n")
              .map((line) => line.trim().replace(/^\*\s*/, ""))
              .filter(Boolean);
            if (tags.length > 0 && tags.every((tag) => jsdocTypeTag.test(tag))) continue;
          }
          context.report({
            loc: comment.loc,
            message:
              "Express intent with names and code structure. Keep prose out of code comments.",
          });
        }
      },
    };
  },
} satisfies Rule;

const timers = new Set<string | undefined>([
  "setTimeout",
  "setInterval",
  "requestAnimationFrame",
  "requestIdleCallback",
]);
const globalObjects = new Set<string | undefined>(["globalThis", "global", "window", "self"]);
const timerMessage =
  "Wait for the event that makes the work ready. Keep time-based behavior in a dedicated scheduler.";

const noAdHocTimers = {
  create(context) {
    const { sourceCode } = context;

    function globalObject(node: Node) {
      return globalObjects.has(nodeName(node)) && isUnshadowed(node, sourceCode);
    }

    function checkPattern(pattern: Node, value: Node | null) {
      if (pattern.type !== "ObjectPattern" || !value || !globalObject(value)) return;
      for (const property of pattern.properties) {
        if (property.type === "Property" && timers.has(nodeName(property.key, property.computed))) {
          context.report({ node: property, message: timerMessage });
        }
      }
    }

    return {
      Program(node) {
        const scope = sourceCode.getScope(node);
        for (const { identifier } of scope.through) {
          if (timers.has(identifier.name))
            context.report({ node: identifier, message: timerMessage });
        }
        for (const name of timers) {
          if (!name) continue;
          const variable = scope.set.get(name);
          if (variable?.defs.length !== 0) continue;
          for (const { identifier } of variable.references) {
            context.report({ node: identifier, message: timerMessage });
          }
        }
      },
      MemberExpression(node) {
        if (timers.has(memberName(node)) && globalObject(node.object)) {
          context.report({ node, message: timerMessage });
        }
      },
      VariableDeclarator(node) {
        checkPattern(node.id, node.init);
      },
      AssignmentExpression(node) {
        checkPattern(node.left, node.right);
      },
    };
  },
} satisfies Rule;

const scrollViews = new Set<string | undefined>(["ScrollView", "FlatList", "SectionList"]);

function jsxName(node: Node) {
  return node.type === "JSXIdentifier" ? node.name : undefined;
}

const scrollInsets = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!scrollViews.has(jsxName(node.name))) return;
        const inset = node.attributes.find(
          (attribute) =>
            attribute.type === "JSXAttribute" &&
            jsxName(attribute.name) === "contentInsetAdjustmentBehavior",
        );
        const automatic =
          inset?.type === "JSXAttribute" &&
          inset.value?.type === "Literal" &&
          inset.value.value === "automatic";
        if (automatic) return;
        context.report({
          node,
          message:
            'Set contentInsetAdjustmentBehavior="automatic". On iOS the large-title header covers the top of a scroll view without it, which hid the sign-in form on iPhone.',
        });
      },
    };
  },
} satisfies Rule;

function enclosingElement(node: Node) {
  let parent = (node as { parent?: Node }).parent;
  while (
    parent &&
    (parent.type === "JSXExpressionContainer" ||
      parent.type === "ConditionalExpression" ||
      parent.type === "LogicalExpression")
  )
    parent = (parent as { parent?: Node }).parent;
  return parent;
}

const scrollRoot = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (!scrollViews.has(jsxName(node.name))) return;
        const horizontal = node.attributes.some(
          (attribute) =>
            attribute.type === "JSXAttribute" && jsxName(attribute.name) === "horizontal",
        );
        if (horizontal) return;
        const parent = enclosingElement((node as { parent?: Node }).parent ?? node);
        if (parent?.type !== "JSXElement" || jsxName(parent.openingElement.name) !== "View") return;
        context.report({
          node,
          message:
            "Render the screen's scroll view directly under the screen, with className=\"flex-1 bg-background\", instead of inside a View. On iPhone the large title collapses and the header blurs over content only when the scroll view is the screen's own child: wrapped in a View, Capshug's Today, History and Reports tabs scrolled under a header that stayed clear. Return a fragment and put overlays such as FloatingBar after the scroll view.",
        });
      },
    };
  },
} satisfies Rule;

const switchAlignment = {
  create(context) {
    const switches = new Set<string>();
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react-native") return;
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier" && nodeName(specifier.imported) === "Switch")
            switches.add(specifier.local.name);
        }
      },
      JSXOpeningElement(node) {
        const name = jsxName(node.name);
        if (name === undefined || !switches.has(name)) return;
        const parent = enclosingElement((node as { parent?: Node }).parent ?? node);
        const alone =
          parent?.type === "JSXElement" &&
          jsxName(parent.openingElement.name) === "View" &&
          parent.openingElement.attributes.length === 0 &&
          parent.children.filter((child) => child.type !== "JSXText" || child.value.trim() !== "")
            .length === 1;
        if (alone) return;
        context.report({
          node,
          message:
            "Wrap React Native's Switch in a View of its own, or use SwitchRow from @quintal/ui/mobile. On iPhone React Native sets alignSelf: \"flex-start\" on every Switch, which overrides the row's items-center and pinned the toggle to the top of its row; inside its own View the row centers the View instead. Uniwind types className on Switch as never, so it can't take self-center.",
        });
      },
    };
  },
} satisfies Rule;

const sheetPresentation = {
  create(context) {
    return {
      Property(node) {
        if (nodeName(node.key, node.computed) !== "presentation") return;
        const values =
          node.value.type === "ConditionalExpression"
            ? [node.value.consequent, node.value.alternate]
            : [node.value];
        const sheet = values.find(
          (value) =>
            value.type === "Literal" && (value.value === "modal" || value.value === "formSheet"),
        );
        if (sheet?.type !== "Literal") return;
        context.report({
          node,
          message: `Open a sheet with sheet(title) from useSheets in @quintal/ui/mobile instead of presentation: "${String(sheet.value)}", and a short one that opens at the height of its content with sheet(title, { height: "content" }). It gives every sheet the top-left close button and the lifted dark surface, which sheets opened by hand were missing on iPhone, and draws a short sheet's title on Android, where a form sheet has no header.`,
        });
      },
    };
  },
} satisfies Rule;

const keyboardScreen = {
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (jsxName(node.name) !== "KeyboardAvoidingView") return;
        context.report({
          node,
          message:
            "Wrap the screen in KeyboardScreen from @quintal/ui/mobile instead of KeyboardAvoidingView. It moves with the keyboard frame by frame through react-native-keyboard-controller, where React Native's own KeyboardAvoidingView lagged behind the iPhone keyboard, and it sets the keyboard offset for the header the screen sits under, which hand-placed ones left at zero, so the iPhone keyboard covered the quick-add bar.",
        });
      },
    };
  },
} satisfies Rule;

const primaryButtonMessage =
  "A screen's main action goes in MainAction, not a primary Button in the screen's content. ActionScreen pins MainAction at the bottom, above the safe area and just above the keyboard, so people always see Save, Add or Continue however long the form is; the owner asked for this in both apps after Add, Save and Continue sat in the middle of a sheet or below the fold. Replace the Button with MainAction (same label, onPress, disabled and loading), or give it kind=\"secondary\" when it isn't the screen's main action.";

const formScreenActionMessage =
  "FormScreen is for pages without a main action, such as a document or a menu of rows, and has no pinned footer. A screen that ends in Save, Add or Continue is an ActionScreen with that action in MainAction, which pins it at the bottom above the safe area and the keyboard, so people always see it, with a peer choice such as Choose a photo in SecondaryAction right under it; the owner asked for this in both apps. Replace FormScreen with ActionScreen and the Button with MainAction.";

function primaryKind(kind: Node | undefined) {
  if (kind?.type !== "JSXAttribute" || kind.value === null) return true;
  const value = kind.value.type === "JSXExpressionContainer" ? kind.value.expression : kind.value;
  const literals =
    value.type === "ConditionalExpression" ? [value.consequent, value.alternate] : [value];
  return literals.some((literal) => literal.type !== "Literal" || literal.value === "primary");
}

const formMainAction = {
  create(context) {
    const screens = new Set<string | undefined>();
    const buttons: Node[] = [];
    const mainActions: Node[] = [];
    return {
      JSXOpeningElement(node) {
        const name = jsxName(node.name);
        if (name === "FormScreen" || name === "ActionScreen") screens.add(name);
        const kind = node.attributes.find(
          (attribute) => attribute.type === "JSXAttribute" && jsxName(attribute.name) === "kind",
        );
        if (name === "Button" && primaryKind(kind)) buttons.push(node);
        if (name === "MainAction" || name === "SecondaryAction") mainActions.push(node);
      },
      "Program:exit"() {
        if (screens.has("FormScreen")) {
          for (const node of [...buttons, ...mainActions]) {
            context.report({ node, message: formScreenActionMessage });
          }
          return;
        }
        if (!screens.has("ActionScreen")) return;
        for (const node of buttons) context.report({ node, message: primaryButtonMessage });
      },
    };
  },
} satisfies Rule;

const pressables = new Set<string | undefined>([
  "Button",
  "MainAction",
  "SecondaryAction",
  "ProviderButton",
  "IconButton",
  "ActionRow",
  "Row",
  "DropdownMenuItem",
  "ContextMenuItem",
]);
const spinners = new Set<string | undefined>([
  "ActivityIndicator",
  "LoaderCircleIcon",
  "Loader2Icon",
  "LoaderIcon",
  "BusyLabel",
]);
const workFlags = new Set<string | undefined>([
  "adding",
  "saving",
  "sending",
  "busy",
  "submitting",
  "working",
]);
const buttonLoadingMessage =
  'Give the button, row or menu item loading={mutation.isPending} instead. The shared Button (and MainAction, SecondaryAction, IconButton, ProviderButton) locks itself from the tap until the result and swaps its label for a spinner in the label\'s colour, keeping its size and telling screen readers it is busy; a phone ActionRow or Row shows the spinner at its end, and a web menu item stays open with the spinner in place of its icon. The owner asked for that state on every button and tappable row in both apps, after some said "Saving…", drew their own spinner or only went grey. Keep the label as it is and drop the hand-made spinner and aria-busy. A sibling that would start a conflicting action, such as Delete beside Save, stays locked with disabled while the button that started the work shows loading.';

function attributeNamed(node: Node, name: string) {
  if (node.type !== "JSXOpeningElement") return undefined;
  return node.attributes.find(
    (attribute) => attribute.type === "JSXAttribute" && jsxName(attribute.name) === name,
  );
}

const buttonLoading = {
  create(context) {
    const { sourceCode } = context;
    const shown = new Set<string>();
    const lockedByHand: { node: Node; work: Set<string> }[] = [];

    function constantValue(node: Node & { type: "Identifier" }) {
      let scope: ReturnType<typeof sourceCode.getScope> | null = sourceCode.getScope(node);
      for (; scope; scope = scope.upper) {
        const variable = scope.set.get(node.name);
        if (!variable) continue;
        const declarator = variable.defs[0]?.node;
        return declarator?.type === "VariableDeclarator" && declarator.id.type === "Identifier"
          ? declarator.init
          : null;
      }
      return null;
    }

    function work(
      node: Node | null | undefined,
      found = new Set<string>(),
      seen = new Set<Node>(),
    ) {
      if (!node || seen.has(node)) return found;
      seen.add(node);
      if (node.type === "Identifier") {
        const value = constantValue(node);
        if (node.name === "isPending") found.add(node.name);
        else if (value) work(value, found, seen);
        else if (workFlags.has(node.name)) found.add(node.name);
      } else if (node.type === "MemberExpression") {
        const name = memberName(node);
        if (name === "isPending") found.add(sourceCode.getText(node.object));
        else if (workFlags.has(name)) found.add(sourceCode.getText(node));
        else work(node.object, found, seen);
      } else if (node.type === "JSXExpressionContainer") work(node.expression, found, seen);
      else if (node.type === "LogicalExpression" || node.type === "BinaryExpression") {
        work(node.left, found, seen);
        work(node.right, found, seen);
      } else if (node.type === "ConditionalExpression") {
        for (const part of [node.test, node.consequent, node.alternate]) work(part, found, seen);
      } else if (node.type === "UnaryExpression") work(node.argument, found, seen);
      else if (node.type === "TemplateLiteral")
        for (const expression of node.expressions) work(expression, found, seen);
      else if (node.type === "CallExpression")
        for (const argument of node.arguments) work(argument, found, seen);
      return found;
    }

    function drawsItsOwnWait(node: Node): boolean {
      if (node.type === "JSXElement")
        return (
          spinners.has(jsxName(node.openingElement.name)) ||
          node.children.some((child) => drawsItsOwnWait(child))
        );
      if (node.type === "JSXFragment") return node.children.some((child) => drawsItsOwnWait(child));
      if (node.type === "JSXExpressionContainer") return work(node.expression).size > 0;
      return false;
    }

    return {
      JSXElement(node) {
        const opening = node.openingElement;
        if (!pressables.has(jsxName(opening.name))) return;
        const handMade = opening.attributes.some((attribute) => {
          if (attribute.type !== "JSXAttribute") return false;
          const name = jsxName(attribute.name);
          if (name === "aria-busy") return true;
          if (name === undefined || name === "loading" || name === "disabled") return false;
          if (/^on[A-Z]/.test(name) || name === "key") return false;
          return work(attribute.value).size > 0;
        });
        if (handMade || node.children.some((child) => drawsItsOwnWait(child))) {
          context.report({ node: opening, message: buttonLoadingMessage });
          return;
        }
        const loading = attributeNamed(opening, "loading");
        if (loading?.type === "JSXAttribute") {
          for (const key of work(loading.value)) shown.add(key);
          return;
        }
        const disabled = attributeNamed(opening, "disabled");
        const waited = work(disabled?.type === "JSXAttribute" ? disabled.value : null);
        if (waited.size > 0) lockedByHand.push({ node: opening, work: waited });
      },
      "Program:exit"() {
        for (const { node, work: waited } of lockedByHand) {
          if ([...waited].some((key) => shown.has(key))) continue;
          context.report({ node, message: buttonLoadingMessage });
        }
      },
    };
  },
} satisfies Rule;

const cacheWrites = new Set<string | undefined>(["setQueryData", "setQueriesData"]);

const cachedWrites = {
  create(context) {
    return {
      CallExpression(node) {
        if (!cacheWrites.has(memberName(node.callee))) return;
        context.report({
          node,
          message:
            "Write through changeCachedQuery/settleCachedQuery so a signed-out account's data can't come back (#202). Start the change in onMutate with changeCachedQuery or startCachedChange, then write the answer with settleCachedQuery from @quintal/api/client.",
        });
      },
    };
  },
} satisfies Rule;

const noMutationCache = {
  create(context) {
    return {
      CallExpression(node) {
        if (memberName(node.callee) !== "getMutationCache") return;
        context.report({
          node,
          message:
            "Unfiltered MutationCache listeners react to background and fallback mutations and can trigger endless retries. Use a filtered subscriber such as followChanges from @quintal/api/client.",
        });
      },
    };
  },
} satisfies Rule;

const noFormatToParts = {
  create(context) {
    return {
      CallExpression(node) {
        if (memberName(node.callee) !== "formatToParts") return;
        context.report({
          node,
          message:
            "Hermes on iPhone has no Intl.NumberFormat formatToParts, so this throws there: it crashed Tastik's list screen on every Stepper count. Format with format() and adjust the string.",
        });
      },
    };
  },
} satisfies Rule;

const routerPushMessage =
  "Move between phone screens with router.navigate instead of router.push. navigate reuses the route that is already focused instead of stacking a duplicate, so a double tap or a repeated launch step can't leave two copies of a screen to back out of. Replace push with navigate.";

const routerNavigate = {
  create(context) {
    const routers = new Set<string>();

    function isRouter(node: Node) {
      if (node.type === "Identifier") return routers.has(node.name);
      return node.type === "CallExpression" && nodeName(node.callee) === "useRouter";
    }

    return {
      ImportDeclaration(node) {
        if (node.source.value !== "expo-router") return;
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier" && nodeName(specifier.imported) === "router") {
            routers.add(specifier.local.name);
          }
        }
      },
      VariableDeclarator(node) {
        if (!node.init || !isRouter(node.init)) return;
        if (node.id.type === "Identifier") {
          routers.add(node.id.name);
          return;
        }
        if (node.id.type !== "ObjectPattern") return;
        for (const property of node.id.properties) {
          if (
            property.type === "Property" &&
            nodeName(property.key, property.computed) === "push"
          ) {
            context.report({ node: property, message: routerPushMessage });
          }
        }
      },
      CallExpression(node) {
        if (node.callee.type !== "MemberExpression" || memberName(node.callee) !== "push") return;
        if (!isRouter(node.callee.object)) return;
        context.report({ node, message: routerPushMessage });
      },
    };
  },
} satisfies Rule;

const windowSizeMessage =
  "Ask whether the screen is wide with useWideScreen from @quintal/ui/mobile, and cap text at a readable width with readableWidth. One rule draws the line, at 700 wide and 500 tall, so a large phone in landscape and iPad split-screen at a narrow width keep the phone layout. Reading the window size elsewhere, or Uniwind's sm:, md: or landscape: classes, would draw it somewhere else.";
const windowSizeImports = new Set<string | undefined>(["useWindowDimensions", "Dimensions"]);
const sizeVariant =
  /(?:^|[\s"'`])(?:max-)?(?:sm|md|lg|xl|2xl|\d?xl|portrait|landscape|min-\[[^\]]*\]|max-\[[^\]]*\]):/;

function classText(value: Node | null | undefined): string {
  if (!value) return "";
  if (value.type === "Literal") return typeof value.value === "string" ? value.value : "";
  if (value.type === "JSXExpressionContainer") return classText(value.expression);
  if (value.type === "TemplateLiteral")
    return [
      ...value.quasis.map((quasi) => quasi.value.raw),
      ...value.expressions.map((expression) => classText(expression)),
    ].join(" ");
  if (value.type === "ConditionalExpression")
    return `${classText(value.consequent)} ${classText(value.alternate)}`;
  if (value.type === "LogicalExpression")
    return `${classText(value.left)} ${classText(value.right)}`;
  return "";
}

const windowSize = {
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react-native") return;
        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportSpecifier" &&
            windowSizeImports.has(nodeName(specifier.imported))
          )
            context.report({ node: specifier, message: windowSizeMessage });
        }
      },
      JSXAttribute(node) {
        const name = jsxName(node.name);
        if (name === undefined || !/(?:^c|C)lassName$/.test(name)) return;
        if (sizeVariant.test(classText(node.value)))
          context.report({ node, message: windowSizeMessage });
      },
    };
  },
} satisfies Rule;

const webFormMessage =
  "Build a web form with useForm from @tanstack/react-form, check it with the product's contract schemas and lay it out with shadcn Field, so every form keeps values, errors and submission the same way. Follow apps/tastik/web/src/features/lists/list-dialog.tsx.";

const webFormsUseTanstackForm = {
  create(context) {
    let usesForm = false;
    return {
      Program(node) {
        usesForm = node.body.some(
          (statement) =>
            statement.type === "ImportDeclaration" &&
            statement.source.value === "@tanstack/react-form" &&
            statement.specifiers.some(
              (specifier) =>
                specifier.type === "ImportSpecifier" && nodeName(specifier.imported) === "useForm",
            ),
        );
      },
      JSXOpeningElement(node) {
        if (usesForm || node.name.type !== "JSXIdentifier" || node.name.name !== "form") return;
        context.report({ node, message: webFormMessage });
      },
    };
  },
} satisfies Rule;

const linkVariantMessage =
  'Draw an action as a button, never as an underlined link: variant="outline" for a second choice next to the main button, variant="destructive" to delete. A real link that opens a page stays an <a> or the router\'s Link with its own link style. The owner asked for this in both apps on 9 December 2026, after underlined actions such as Create an account looked random to him; Forgot password under the password field is the one action he kept as a link. shadcn\'s Button still has its link variant because the shadcn CLI owns that file.';

function namesLink(node: Node | null | undefined): boolean {
  if (!node) return false;
  switch (node.type) {
    case "Literal":
      return node.value === "link";
    case "TemplateLiteral":
      return node.expressions.length === 0 && node.quasis[0]?.value.cooked === "link";
    case "JSXExpressionContainer":
    case "TSAsExpression":
    case "TSSatisfiesExpression":
      return namesLink(node.expression);
    case "ConditionalExpression":
      return namesLink(node.consequent) || namesLink(node.alternate);
    case "LogicalExpression":
      return namesLink(node.left) || namesLink(node.right);
    default:
      return false;
  }
}

const noLinkVariant = {
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.type !== "JSXIdentifier" || node.name.name !== "variant") return;
        if (namesLink(node.value)) context.report({ node, message: linkVariantMessage });
      },
      Property(node) {
        if (nodeName(node.key, node.computed) !== "variant") return;
        if (namesLink(node.value)) context.report({ node, message: linkVariantMessage });
      },
    };
  },
} satisfies Rule;

export default {
  meta: { name: "product-rules" },
  rules: {
    "no-source-comments": noSourceComments,
    "no-ad-hoc-timers": noAdHocTimers,
    "scroll-insets": scrollInsets,
    "scroll-root": scrollRoot,
    "switch-alignment": switchAlignment,
    "sheet-presentation": sheetPresentation,
    "keyboard-screen": keyboardScreen,
    "form-main-action": formMainAction,
    "button-loading": buttonLoading,
    "cached-writes": cachedWrites,
    "no-mutation-cache": noMutationCache,
    "no-format-to-parts": noFormatToParts,
    "router-navigate": routerNavigate,
    "window-size": windowSize,
    "web-forms-use-tanstack-form": webFormsUseTanstackForm,
    "no-link-variant": noLinkVariant,
    "no-manual-memo": noManualMemo,
    "no-hookless-use-function": noHooklessUseFunction,
  },
};
