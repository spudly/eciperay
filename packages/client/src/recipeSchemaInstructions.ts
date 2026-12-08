import type {PublicRecipeDetail} from '@eciperay/types';

type SchemaInstruction = Record<string, unknown>;
type InstructionRow = PublicRecipeDetail['instructions'][number];

const buildSchemaStep = (
  row: InstructionRow,
  position: number,
): SchemaInstruction => {
  const step: SchemaInstruction = {
    '@type': 'HowToStep',
    'text': row.body,
    position,
  };
  if (row.title) {
    step['name'] = row.title;
  }
  return step;
};

type SectionState = {
  section: SchemaInstruction | null;
  steps: SchemaInstruction[];
};

const flushSection = (out: SchemaInstruction[], state: SectionState): void => {
  if (state.section) {
    state.section['itemListElement'] = state.steps;
    out.push(state.section);
    state.section = null;
    state.steps = [];
  }
};

const openSection = (
  out: SchemaInstruction[],
  state: SectionState,
  row: InstructionRow,
): void => {
  flushSection(out, state);
  state.section = {'@type': 'HowToSection', 'name': row.body};
};

/**
 * Regroup the flat instruction list into schema.org sections (#896):
 * steps before the first heading emit as bare HowToSteps; each heading
 * row opens a HowToSection collecting the step rows that follow it.
 * `position` counts step rows only (continuous across sections, per
 * Stephen's approved answer) and a step's `title` emits as its `name`.
 */
export const buildSchemaInstructions = (
  instructions: PublicRecipeDetail['instructions'],
): SchemaInstruction[] => {
  const out: SchemaInstruction[] = [];
  const state: SectionState = {section: null, steps: []};
  let position = 0;
  for (const row of instructions) {
    if (row.kind === 'heading') {
      openSection(out, state, row);
      continue;
    }
    position += 1;
    const step = buildSchemaStep(row, position);
    if (state.section) {
      state.steps.push(step);
    } else {
      out.push(step);
    }
  }
  flushSection(out, state);
  return out;
};
