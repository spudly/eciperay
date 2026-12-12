/* eslint-disable max-lines -- one cohesive section (candidate rows, match cards, and the section shell) in one module, mirroring the AdminDataQualityPage file convention */
import {Button, Card, Col, Row, Text} from '@spudly/ui';

/**
 * The #1051 nutrition matching-confirmation section of the admin
 * data-quality page: ingredients whose stored nutrition values are
 * unconfirmed AI estimates, each with the USDA FoodData Central /
 * Open Food Facts entries the lookup proposed below the auto-accept
 * threshold. This is a section of the existing DQ page — the same
 * surface an admin already works — not a parallel flow.
 *
 * Confirming a candidate replaces the estimate with that entry's
 * real-source values for every recipe and meal using the ingredient;
 * keeping the estimate settles the ingredient until a better match
 * appears. OFF candidates carry the Open Food Facts attribution
 * (ODbL) inline, the same attribution the values keep when shown.
 */

export type AdminDataQualityNutritionCandidate = {
  candidateId: string;
  provenance: 'usda_fdc' | 'open_food_facts';
  /** FDC fdcId for USDA, product code for OFF. */
  sourceRef: string;
  sourceDataset: 'foundation' | 'sr_legacy' | 'branded' | null;
  sourceBrand: string | null;
  /** The source entry's own name. */
  matchedName: string;
  /** Name-match score in [0, 1]; always below the auto-accept threshold. */
  score: number;
  caloriesKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fiberG: number | null;
  fatG: number | null;
  sodiumMg: number | null;
};

export type AdminDataQualityNutritionMatch = {
  nutritionId: string;
  ingredientName: string;
  /** Recipe/meal ingredient rows currently using this estimate. */
  usageCount: number;
  candidates: AdminDataQualityNutritionCandidate[];
};

const labels = {
  confirmMatch: 'Confirm match',
  keepAiEstimate: 'Keep AI estimate',
} as const;

const datasetLabels: Record<
  NonNullable<AdminDataQualityNutritionCandidate['sourceDataset']>,
  string
> = {
  foundation: 'Foundation Foods',
  sr_legacy: 'SR Legacy',
  branded: 'Branded Foods',
};

function candidateSourceLabel(
  candidate: AdminDataQualityNutritionCandidate,
): string {
  const parts = [
    candidate.provenance === 'usda_fdc'
      ? 'USDA FoodData Central'
      : 'Open Food Facts',
  ];
  if (candidate.sourceDataset) {
    parts.push(datasetLabels[candidate.sourceDataset]);
  }
  if (candidate.sourceBrand) {
    parts.push(candidate.sourceBrand);
  }
  parts.push(`match ${Math.round(candidate.score * 100)}%`);
  return parts.join(' · ');
}

function candidateValuesLabel(
  candidate: AdminDataQualityNutritionCandidate,
): string | null {
  const parts: string[] = [];
  if (candidate.caloriesKcal !== null) {
    parts.push(`${candidate.caloriesKcal} cal`);
  }
  if (candidate.proteinG !== null) {
    parts.push(`${candidate.proteinG}g protein`);
  }
  if (candidate.carbsG !== null) {
    parts.push(`${candidate.carbsG}g carbs`);
  }
  if (candidate.fiberG !== null) {
    parts.push(`${candidate.fiberG}g fiber`);
  }
  if (candidate.fatG !== null) {
    parts.push(`${candidate.fatG}g fat`);
  }
  if (candidate.sodiumMg !== null) {
    parts.push(`${candidate.sodiumMg}mg sodium`);
  }
  return parts.length > 0 ? `${parts.join(' · ')} per 100g` : null;
}

export type AdminDataQualityNutritionMatchesSectionProps = {
  matches: AdminDataQualityNutritionMatch[];
  /** Nutrition id whose confirm action is running, if any. */
  confirmingId: string | null;
  /** Nutrition id whose keep-estimate action is running, if any. */
  rejectingId: string | null;
  onConfirm: (nutritionId: string, candidateId: string) => void;
  onReject: (nutritionId: string) => void;
};

function NutritionMatchCandidateRow({
  match,
  candidate,
  confirming,
  onConfirm,
}: {
  match: AdminDataQualityNutritionMatch;
  candidate: AdminDataQualityNutritionCandidate;
  confirming: boolean;
  onConfirm: (nutritionId: string, candidateId: string) => void;
}) {
  const valuesLabel = candidateValuesLabel(candidate);
  return (
    <Row
      gap="s"
      wrap
    >
      <Col
        gap="xs"
        grow
        shrink
        flexBasis={0}
        minWidth={0}
      >
        <Text
          variant="strong"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {candidate.matchedName}
        </Text>
        <Text variant="hint">{candidateSourceLabel(candidate)}</Text>
        {valuesLabel ? <Text variant="hint">{valuesLabel}</Text> : null}
        {candidate.provenance === 'open_food_facts' ? (
          <Text variant="hint">
            Data from Open Food Facts contributors, available under the Open
            Database License (ODbL).
          </Text>
        ) : null}
      </Col>
      <Button
        size="sm"
        variant="primary"
        loading={confirming}
        accessibilityLabel={`Confirm match ${candidate.matchedName} for ${match.ingredientName}`}
        onPress={() => {
          onConfirm(match.nutritionId, candidate.candidateId);
        }}
      >
        {labels.confirmMatch}
      </Button>
    </Row>
  );
}

function NutritionMatchCard({
  match,
  confirmingId,
  rejectingId,
  onConfirm,
  onReject,
}: {
  match: AdminDataQualityNutritionMatch;
  confirmingId: string | null;
  rejectingId: string | null;
  onConfirm: (nutritionId: string, candidateId: string) => void;
  onReject: (nutritionId: string) => void;
}) {
  return (
    <Card variant="compact">
      <Col gap="m">
        <Col gap="xs">
          <Text
            variant="strong"
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {match.ingredientName}
          </Text>
          <Text variant="hint">
            {match.usageCount === 1
              ? 'AI-estimated values · used by 1 recipe or meal ingredient'
              : `AI-estimated values · used by ${match.usageCount} recipe or meal ingredients`}
          </Text>
        </Col>
        {match.candidates.map(candidate => (
          <NutritionMatchCandidateRow
            key={candidate.candidateId}
            match={match}
            candidate={candidate}
            confirming={confirmingId === match.nutritionId}
            onConfirm={onConfirm}
          />
        ))}
        <Row
          gap="s"
          wrap
        >
          <Button
            size="sm"
            variant="secondary"
            loading={rejectingId === match.nutritionId}
            accessibilityLabel={`Keep AI estimate for ${match.ingredientName}`}
            onPress={() => {
              onReject(match.nutritionId);
            }}
          >
            {labels.keepAiEstimate}
          </Button>
        </Row>
      </Col>
    </Card>
  );
}

export function AdminDataQualityNutritionMatchesSection({
  matches,
  confirmingId,
  rejectingId,
  onConfirm,
  onReject,
}: AdminDataQualityNutritionMatchesSectionProps) {
  return (
    <Col gap="s">
      <Text variant="subheading">Nutrition matches to confirm</Text>
      <Text variant="hint">
        These ingredients currently use AI-estimated nutrition values. Confirm
        a source entry to replace the estimate with real values everywhere the
        ingredient is used, or keep the estimate.
      </Text>
      {matches.map(match => (
        <NutritionMatchCard
          key={match.nutritionId}
          match={match}
          confirmingId={confirmingId}
          rejectingId={rejectingId}
          onConfirm={onConfirm}
          onReject={onReject}
        />
      ))}
    </Col>
  );
}
