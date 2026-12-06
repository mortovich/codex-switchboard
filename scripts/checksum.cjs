const { createHash } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { writeFile } = require('node:fs/promises');
const path = require('node:path');

async function main() {
  const directory = path.resolve(__dirname, '..', 'release');
  const file = 'build.exe';
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(path.join(directory, file))) digest.update(chunk);
  await writeFile(path.join(directory, 'SHA256SUMS.txt'), digest.digest('hex') + '  ' + file + '\n');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
