import { execFileSync } from "node:child_process";
import type { AppPart } from "./app-parts.ts";

export const verifySurfaces = [
  "web",
  "site",
  "desktop",
  "mobile",
  "server",
] as const satisfies readonly AppPart[];

const skills = ".agents/skills";
const surfaceSkills = verifySurfaces.map((surface) => `verify-${surface}`).join(", ");

export function verifySkillProblems(paths: readonly string[]): string[] {
  const files = new Set(paths);
  const verifySkills = new Set(
    paths
      .map((path) => path.split("/"))
      .filter(
        ([dot, folder, name]) =>
          `${dot}/${folder}` === skills && name?.startsWith("verify-") === true,
      )
      .map(([, , name]) => name!),
  );
  const extraSkills = [...verifySkills]
    .filter((name) => !(verifySurfaces as readonly string[]).includes(name.slice("verify-".length)))
    .sort()
    .map(
      (name) =>
        `${skills}/${name} isn't a surface's verify skill. Verification is one skill per surface (${surfaceSkills}), and each picks the product with --app, so a new product adds a config instead of copying a skill. Move its setup into ${skills}/verify-<surface>/<product>.ts and list it in that skill's cli.ts.`,
    );
  const productSurfaces = new Set(
    paths
      .map((path) => path.split("/"))
      .filter(
        ([apps, product, part, file]) =>
          apps === "apps" &&
          !product?.startsWith(".") &&
          file !== undefined &&
          (verifySurfaces as readonly string[]).includes(part ?? ""),
      )
      .map(([, product, part]) => `${product}/${part}`),
  );
  const unverified = [...productSurfaces]
    .filter((productPart) => {
      const [product, part] = productPart.split("/");
      return !files.has(`${skills}/verify-${part}/${product}.ts`);
    })
    .sort()
    .map((productPart) => {
      const [product, part] = productPart.split("/");
      return `apps/${productPart} has no ${skills}/verify-${part}/${product}.ts, so verify-${part} --app ${product} can't check it. Add the app's config there and list it in ${skills}/verify-${part}/cli.ts.`;
    });
  return [...extraSkills, ...unverified];
}

if (import.meta.main) {
  const paths = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", skills],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean);
  const problems = verifySkillProblems(paths);
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
