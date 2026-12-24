import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export type DockerfileFs = {
  readFileSync: typeof readFileSync;
};

export type DockerfileGithubShaResult = {
  ok: boolean;
  errors: string[];
};

// The server reads process.env.GITHUB_SHA at runtime to stamp github_sha
// on PostHog events (#1130). Docker stages do not inherit ENV, so the
// runner stage must re-declare the deploy build-arg — losing it silently
// breaks deployment attribution in every deployed app (#1394).
export const dockerfileStage = (
  dockerfile: string,
  name: string,
): string | null => {
  const stages = dockerfile.split(/^FROM /m).slice(1);
  return stages.find((part) => part.includes(` AS ${name}\n`)) ?? null;
};

export const checkDockerfileGithubSha = (
  dockerfile: string,
): DockerfileGithubShaResult => {
  const errors: string[] = [];

  const build = dockerfileStage(dockerfile, 'build');
  if (!build) {
    errors.push('Dockerfile has no build stage');
  } else if (!/^ARG GITHUB_SHA$/m.test(build)) {
    errors.push('build stage does not declare ARG GITHUB_SHA');
  }

  const runner = dockerfileStage(dockerfile, 'runner');
  if (!runner) {
    errors.push('Dockerfile has no runner stage');
  } else {
    if (!/^ARG GITHUB_SHA$/m.test(runner)) {
      errors.push(
        'runner stage does not declare ARG GITHUB_SHA — the runtime process cannot see the deploy build-arg',
      );
    }
    if (!/^ENV GITHUB_SHA=\$\{GITHUB_SHA\}$/m.test(runner)) {
      errors.push('runner stage does not set ENV GITHUB_SHA=${GITHUB_SHA}');
    }
  }

  return {ok: errors.length === 0, errors};
};

export const runDockerfileGithubShaCheck = (
  root: string,
  fs: DockerfileFs,
): DockerfileGithubShaResult =>
  checkDockerfileGithubSha(fs.readFileSync(join(root, 'Dockerfile'), 'utf8'));
