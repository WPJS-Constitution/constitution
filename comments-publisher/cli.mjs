// node comments-publisher/cli.mjs <source checkout>
// Environment: PRIVATE_TOKEN, PUBLIC_TOKEN, INTAKE_REPOSITORY, PUBLIC_REPOSITORY.

import { resolve } from "node:path";
import { publishApproved } from "./publish.mjs";

const names = ["PRIVATE_TOKEN", "PUBLIC_TOKEN", "INTAKE_REPOSITORY", "PUBLIC_REPOSITORY"];
const missing = names.filter(name => !process.env[name]);
if (missing.length || process.argv.length !== 3) {
  console.error(`Usage: node comments-publisher/cli.mjs <source checkout>, with ${names.join(", ")} set. Missing: ${missing.join(", ") || "the source checkout"}.`);
  process.exit(2);
}

const { failed } = await publishApproved({
  privateToken: process.env.PRIVATE_TOKEN,
  publicToken: process.env.PUBLIC_TOKEN,
  intakeRepository: process.env.INTAKE_REPOSITORY,
  publicRepository: process.env.PUBLIC_REPOSITORY,
  sourceDir: resolve(process.argv[2])
});
if (failed.length) {
  console.error(`${failed.length} approved comment(s) could not be published: #${failed.join(", #")}.`);
  process.exit(1);
}
