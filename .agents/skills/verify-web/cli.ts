import { runFinancesWeb } from "../verify-finances-web/web.ts";
import { runHelloWeb } from "../verify-hello-web/cli.ts";

const [product, ...args] = process.argv.slice(2);

switch (product) {
  case "hello":
    process.exitCode = await runHelloWeb(args);
    break;
  case "finances":
    process.exitCode = await runFinancesWeb(args);
    break;
  case undefined:
  case "--help":
    console.log(
      "Usage: node .agents/skills/verify-web/cli.ts <hello|finances> <command> [--run <id>]",
    );
    console.log("Use <product> --help to list its commands.");
    break;
  default:
    console.error(`Unknown web verification product "${product}". Choose hello or finances.`);
    process.exitCode = 1;
}
