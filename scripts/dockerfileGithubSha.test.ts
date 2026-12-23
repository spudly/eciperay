import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

// The server reads process.env.GITHUB_SHA at runtime to stamp github_sha
// on PostHog events (#1130). Docker stages do not inherit ENV, so the
// runner stage must re-declare the build-arg — losing this silently
// breaks deployment attribution in every deployed app (#1394).
const dockerfile = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'Dockerfile'),
  'utf8',
);

const stageNamed = (name: string): string => {
  const stages = dockerfile.split(/^FROM /m).slice(1);
  const stage = stages.find((part) => part.includes(` AS ${name}\n`));
  if (!stage) {
    throw new Error(`Dockerfile has no stage named ${name}`);
  }
  return stage;
};

describe('Dockerfile GITHUB_SHA', () => {
  it('declares the build-arg in the build stage', () => {
    expect(stageNamed('build')).toMatch(/^ARG GITHUB_SHA$/m);
  });

  it('carries GITHUB_SHA into the runner stage runtime environment', () => {
    const runner = stageNamed('runner');
    expect(runner).toMatch(/^ARG GITHUB_SHA$/m);
    expect(runner).toMatch(/^ENV GITHUB_SHA=\$\{GITHUB_SHA\}$/m);
  });
});
