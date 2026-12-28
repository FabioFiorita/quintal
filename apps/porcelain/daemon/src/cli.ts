#!/usr/bin/env -S node --disable-warning=ExperimentalWarning
import { z } from "zod";
import { commands } from "./cli/commands.ts";
import { SetupError } from "./config.ts";

const usage = Object.entries(commands)
  .map(([name, command]) => `  porcelain ${name} ${command.usage}`.trimEnd())
  .join("\n");

function problemIn(error: unknown) {
  if (error instanceof z.ZodError) return z.prettifyError(error);
  if (error instanceof SetupError) return error.message;
  if (error instanceof Error && "code" in error) return error.message;
  throw error;
}

const args = process.argv.slice(2);
const words = args.slice(0, 2).join(" ") in commands ? 2 : 1;
const command = commands[args.slice(0, words).join(" ")];

if (command) {
  try {
    const answer = await command.run(args.slice(words));
    console.log(typeof answer === "string" ? answer : JSON.stringify(answer, null, 2));
  } catch (error) {
    console.error(problemIn(error));
    process.exitCode = 1;
  }
} else {
  console.error(`Usage:\n${usage}`);
  process.exitCode = 1;
}
