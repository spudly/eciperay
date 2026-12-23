import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  checkDockerfileGithubSha,
  dockerfileStage,
  runDockerfileGithubShaCheck,
  type DockerfileFs,
} from './dockerfileGithubSha.ts';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

const dockerfileWith = (build: string, runner: string): string =>
  `FROM node AS build\n${build}\nFROM node AS runner\n${runner}\n`;

describe('dockerfileStage', () => {
  it('returns null for a stage that does not exist', () => {
    expect(dockerfileStage('FROM node AS build\n', 'runner')).toBeNull();
  });
});

describe('checkDockerfileGithubSha', () => {
  it('passes when both stages carry GITHUB_SHA', () => {
    const dockerfile = dockerfileWith(
      'ARG GITHUB_SHA\nENV GITHUB_SHA=${GITHUB_SHA}',
      'ARG GITHUB_SHA\nENV GITHUB_SHA=${GITHUB_SHA}',
    );
    expect(checkDockerfileGithubSha(dockerfile)).toEqual({ok: true, errors: []});
  });

  it('fails when the build stage is missing', () => {
    const result = checkDockerfileGithubSha(
      'FROM node AS runner\nARG GITHUB_SHA\nENV GITHUB_SHA=${GITHUB_SHA}\n',
    );
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Dockerfile has no build stage');
  });

  it('fails when the build stage loses the ARG', () => {
    const result = checkDockerfileGithubSha(
      dockerfileWith('', 'ARG GITHUB_SHA\nENV GITHUB_SHA=${GITHUB_SHA}'),
    );
    expect(result.ok).toBe(false);
    expect(result.errors).toContain(
      'build stage does not declare ARG GITHUB_SHA',
    );
  });

  it('fails when the runner stage is missing', () => {
    const result = checkDockerfileGithubSha('FROM node AS build\nARG GITHUB_SHA\n');
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Dockerfile has no runner stage');
  });

  it('fails when the runner stage loses the ARG or the ENV', () => {
    const result = checkDockerfileGithubSha(dockerfileWith('ARG GITHUB_SHA', ''));
    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(2);
  });
});

describe('runDockerfileGithubShaCheck', () => {
  it('passes against the repo Dockerfile', () => {
    const fs: DockerfileFs = {readFileSync};
    expect(runDockerfileGithubShaCheck(repoRoot, fs)).toEqual({
      ok: true,
      errors: [],
    });
  });

  it('reads the Dockerfile under the given root', () => {
    const fs: DockerfileFs = {
      readFileSync: jest.fn().mockReturnValue('FROM node AS build\n'),
    };
    const result = runDockerfileGithubShaCheck('/repo', fs);
    expect(fs.readFileSync).toHaveBeenCalledWith('/repo/Dockerfile', 'utf8');
    expect(result.ok).toBe(false);
  });
});
