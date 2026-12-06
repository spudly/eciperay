import type {Instruction, InstructionInput} from '@eciperay/types';

export const makeInstruction = (
  overrides: Partial<Instruction> = {},
): Instruction => ({
  id: 'instruction-uuid-1',
  recipeVersionId: 'version-uuid-1',
  stepNumber: 1,
  kind: 'step',
  title: null,
  body: 'Mix the ingredients together.',
  estimatedDurationMin: null,
  ingredientReferences: [],
  ...overrides,
});

export const makeInstructionInput = (
  overrides: Partial<InstructionInput> = {},
): InstructionInput => ({
  stepNumber: 1,
  body: 'Mix the ingredients together.',
  ...overrides,
});
