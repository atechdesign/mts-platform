const fs = require("fs");
const path = require("path");

const files = [
  "src/routes/tax-json.ts",
  "src/routes/company-json.ts",
  "src/routes/resource-json.ts",
  "src/routes/fees-json.ts",
  "src/routes/concession-project-json.ts",
  "src/routes/fines-json.ts",
  "src/routes/concession-json.ts",
  "src/routes/customs-json.ts",
];

files.forEach((file) => {
  const fullPath = path.resolve(__dirname, file);
  let content = fs.readFileSync(fullPath, "utf8");

  // Replace ../../../../data/json with the intelligent one
  const regex =
    /path\.resolve\([\s\n]*__dirname,[\s\n]*"\.\.\/\.\.\/\.\.\/\.\.\/data\/json\/([^"]+)"[\s\n]*\)/g;

  content = content.replace(
    regex,
    `path.resolve(__dirname, process.env.NODE_ENV === "production" ? "../../../data/json/$1" : "../../../../data/json/$1")`,
  );

  fs.writeFileSync(fullPath, content);
  console.log("Updated " + file);
});
