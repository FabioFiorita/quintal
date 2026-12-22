import { VerifyCli, type VerifyRun } from "./verify-cli.ts";

const [stateRoot = "", ...args] = process.argv.slice(2);

class FakeTarget extends VerifyCli {
  protected async checkDependencies() {}

  protected async launch(run: VerifyRun) {
    return {
      cwd: run.directory,
      file: process.execPath,
      args: [
        "--eval",
        `require("node:http").createServer((_, response) => response.end("ok")).listen(${run.port}, "127.0.0.1")`,
      ],
    };
  }

  protected async healthy(run: VerifyRun) {
    try {
      return (await fetch(run.url)).ok;
    } catch {
      return false;
    }
  }
}

process.exitCode = await new FakeTarget(stateRoot).run(args);
