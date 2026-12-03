import type {MealPlanUndo} from '@eciperay/client';
import {tokens} from '@spudly/ui';
import {useEffect} from 'react';
import {Pressable} from 'react-native';
import {Text, XStack, YStack} from 'tamagui';

/**
 * The Undo snackbar (#777, tranche 1): the host panel shown
 * after a meal-plan drag or delete, following the Google
 * Calendar post-drag pattern. The inline-editing hook owns the
 * pending undo (the pre-mutation entry snapshot in the shared
 * client core); this panel only renders its message and reports
 * the Undo / dismiss intents. It auto-dismisses after 8 seconds
 * — the undo stays single-step and time-boxed, like the
 * pattern it follows. With no pending undo it renders nothing,
 * so hosts render it unconditionally.
 *
 * The DS MealPlanDetailPage has no snackbar surface, so — like
 * the MovePicker panel beside it — this host panel is composed
 * from Tamagui primitives in design-system tokens; if the DS
 * grows a snackbar primitive, this is the panel that adopts it.
 */
export const UNDO_SNACKBAR_AUTO_DISMISS_MS = 8000;

export const MealPlanUndoSnackbar = ({
  undo,
  onUndo,
  onDismiss,
}: {
  undo: MealPlanUndo | null;
  onUndo: () => void;
  onDismiss: () => void;
}) => {
  const message = undo?.message;
  useEffect(() => {
    if (!message) {
      return undefined;
    }
    const timer = setTimeout(onDismiss, UNDO_SNACKBAR_AUTO_DISMISS_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [message, onDismiss]);

  if (!undo) {
    return null;
  }
  return (
    <YStack
      position="absolute"
      left={0}
      right={0}
      bottom={0}
      zIndex={10}
      padding="$4"
      gap="$3"
      backgroundColor={tokens.colors.gray.gray2}
      borderColor={tokens.colors.gray.gray6}
      borderWidth={1}
      borderRadius="$4"
      margin="$4"
      accessibilityLiveRegion="polite"
    >
      <XStack alignItems="center" gap="$4" flexWrap="wrap">
        <Text fontSize="$5" flex={1}>
          {undo.message}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo the last meal plan edit"
          onPress={onUndo}
        >
          <Text paddingVertical="$2" fontWeight="600">
            Undo
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss the undo message"
          onPress={onDismiss}
        >
          <Text paddingVertical="$2">Dismiss</Text>
        </Pressable>
      </XStack>
    </YStack>
  );
};
