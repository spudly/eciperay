/* eslint-disable max-lines -- one cohesive section (candidate rows, match cards, and the section shell) in one module, mirroring the AdminDataQualityPage file convention */
import {Button} from '@spudly/ui/widgets/actions/Button';
import {Card} from '@spudly/ui/widgets/layout/Card';
import {Col} from '@spudly/ui/widgets/layout/Col';
import {Row} from '@spudly/ui/widgets/layout/Row';
import {Text} from '@spudly/ui/widgets/data/Text';
import type {FC} from 'react';

import type {
  AdminDataQualityNutritionCandidate,
  AdminDataQualityNutritionMatch,
} from './AdminDataQualityNutritionMatches.js';

/**
 * The #1051 nutrition matching-confirmation section of the admin data-quality
 * page: ingredients whose stored nutrition values are unconfirmed AI estimates,
 * each with the USDA FoodData Central / Open Food Facts entries the lookup
 * proposed below the auto-accept threshold. Confirming a candidate replaces the
 * estimate with that entry's real-source values everywhere the ingredient is
 * used; keeping the estimate settles it until a better match appears. OFF
 * candidates carry the Open Food Facts attribution (ODbL) inline.
 */

const labels = {
  confirmMatch: 'Confirm match',
  keepAiEstimate: 'Keep AI estimate',
  offAttribution:
    'Data from Open Food Facts contributors, available under the Open Database License (ODbL).',
  sectionTitle: 'Nutrition matches to confirm',
  sectionHint:
    'These ingredients currently use AI-estimated nutrition values. Confirm a source entry to replace the estimate with real values everywhere the ingredient is used, or keep the estimate.',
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

type NutritionMatchCandidateRowProps = {
  /** The match the candidate belongs to. */
  match: AdminDataQualityNutritionMatch;
  /** The source entry proposed for the ingredient. */
  candidate: AdminDataQualityNutritionCandidate;
  /** Whether this match's confirm action is running. */
  confirming: boolean;
  /** Confirm the candidate for the ingredient. */
  onConfirm: (nutritionId: string, candidateId: string) => void;
};

const NutritionMatchCandidateRow: FC<NutritionMatchCandidateRowProps> = ({
  match,
  candidate,
  confirming,
  onConfirm,
}) => {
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
          <Text variant="hint">{labels.offAttribution}</Text>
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
};

type NutritionMatchCardProps = {
  /** The ingredient match to render. */
  match: AdminDataQualityNutritionMatch;
  /** Nutrition id whose confirm action is running, if any. */
  confirmingId: string | null;
  /** Nutrition id whose keep-estimate action is running, if any. */
  rejectingId: string | null;
  /** Confirm a candidate, replacing the estimate with its values. */
  onConfirm: (nutritionId: string, candidateId: string) => void;
  /** Keep the AI estimate for the ingredient. */
  onReject: (nutritionId: string) => void;
};

const NutritionMatchCard: FC<NutritionMatchCardProps> = ({
  match,
  confirmingId,
  rejectingId,
  onConfirm,
  onReject,
}) => {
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
};

export type AdminDataQualityNutritionMatchesSectionProps = {
  /** Ingredients with AI-estimated nutrition and their candidate matches. */
  matches: AdminDataQualityNutritionMatch[];
  /** Nutrition id whose confirm action is running, if any. */
  confirmingId: string | null;
  /** Nutrition id whose keep-estimate action is running, if any. */
  rejectingId: string | null;
  /** Confirm a candidate, replacing the estimate with its values. */
  onConfirm: (nutritionId: string, candidateId: string) => void;
  /** Keep the AI estimate for the ingredient. */
  onReject: (nutritionId: string) => void;
};

export const AdminDataQualityNutritionMatchesSection: FC<
  AdminDataQualityNutritionMatchesSectionProps
> = ({matches, confirmingId, rejectingId, onConfirm, onReject}) => {
  return (
    <Col gap="s">
      <Text variant="subheading">{labels.sectionTitle}</Text>
      <Text variant="hint">{labels.sectionHint}</Text>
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
};
