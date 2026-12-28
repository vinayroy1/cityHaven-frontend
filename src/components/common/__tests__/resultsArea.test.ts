/** Directories with a box under the results must keep it below the first screen (see ResultsArea). */
import { readFileSync } from "fs";
import { join } from "path";

const SRC = join(__dirname, "../../..");

test.each([
  "app/agents/components/AgentsDirectoryClient.tsx",
  "app/interior-designers/DirectoryClient.tsx",
  "app/new-projects/components/NewProjectsClient.tsx",
  "app/stays/StaysDirectory.tsx",
  "components/architect/public/DirectoryClient.tsx",
  "components/construction/public/DirectoryClient.tsx",
  "components/pandit/public/DirectoryClient.tsx",
  "app/propertySearch/SearchPageClient.tsx",
])("%s shows its results in ResultsArea", (file) => {
  expect(readFileSync(join(SRC, file), "utf8")).toMatch(/<ResultsArea[ >]/);
});

/** Opening on the visitor's city narrows the list: cards in both lists must not slide up from below (layout shift). */
test.each(["app/flatmates/page.tsx", "app/new-projects/components/NewProjectsClient.tsx"])(
  "%s draws a new place's results as a fresh list",
  (file) => {
    expect(readFileSync(join(SRC, file), "utf8")).toMatch(/<div key=\{`\$\{(listings|projects)\[0\]\.id\}-\$\{total(Projects)?\}`\}/);
  },
);
