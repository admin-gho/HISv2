const fs = require('fs');
const path = require('path');

const outputDir = path.join(
  process.cwd(),
  'src',
  'app',
  'generated'
);

fs.mkdirSync(outputDir, {
  recursive: true
});

const buildDate = new Date().toISOString();

const content = `
export const BUILD_INFO = {
  buildDate: '${buildDate}'
} as const;
`;

const outputFile = path.join(
  outputDir,
  'build-info.ts'
);

fs.writeFileSync(
  outputFile,
  content,
  'utf8'
);

console.log(
  'Generated:',
  outputFile
);

console.log(
  'Build Date:',
  buildDate
);