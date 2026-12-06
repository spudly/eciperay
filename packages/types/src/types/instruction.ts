export type InstructionKind = 'step' | 'heading';

export type Instruction = {
  id: string;
  recipeVersionId: string;
  stepNumber: number;
  /**
   * Row discriminator (#896 tranche 1): 'step' rows are ordinary
   * instructions; 'heading' rows are section headings (e.g. from a
   * schema.org HowToSection or a WPRM instruction group) whose text
   * lives in `body`. Heading rows occupy a stepNumber slot in storage;
   * display numbering counts step rows only.
   */
  kind: InstructionKind;
  body: string;
  /**
   * The step's name (schema.org HowToStep.name), when the source gave
   * one alongside its text. Null for heading rows and unnamed steps.
   */
  title: string | null;
  estimatedDurationMin: number | null;
  /**
   * Ordered IDs of the ingredients (same recipe version) this step uses
   * (#643). Many-to-many: one ingredient may be referenced by several
   * steps. Empty for legacy recipes that have no links yet — cook mode
   * falls back to the full ingredient list in that case.
   */
  ingredientReferences: string[];
};

export type InstructionInput = Omit<
  Instruction,
  | 'id'
  | 'recipeVersionId'
  | 'estimatedDurationMin'
  | 'ingredientReferences'
  | 'kind'
  | 'title'
> & {
  /**
   * Optional on input: hosts that do not emit section headings yet omit
   * it and the server stores 'step'. Heading rows carry their text in
   * `body`, a null `title`, and no ingredient references.
   */
  kind?: InstructionKind;
  /** Optional on input: omitted reads as null (no step name). */
  title?: string | null;
  /**
   * Optional on input: hosts that do not link ingredients yet omit it and
   * the server stores an empty list. When present, every ID must belong
   * to an ingredient of the same recipe version (validated on write).
   */
  ingredientReferences?: string[];
};
