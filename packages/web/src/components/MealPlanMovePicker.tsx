import {tokens} from '@spudly/ui';
import {useState} from 'react';
import {Pressable} from 'react-native';
import {Text, YStack} from 'tamagui';

/**
 * The "Move to day…" picker (#646, tranche 4): the non-drag
 * alternative to dragging a plan entry between days (the
 * Material rule the approved plan follows — every drag action
 * needs a single-click path, and on phones this picker is the
 * primary cross-day path). The host panel lists the plan's
 * entries; selecting one lists the plan's days; selecting a day
 * performs the move through the inline-editing hook (the same
 * moveEntry plan edit a drop on that day resolves to).
 */
export const MealPlanMovePicker = ({
  entries,
  days,
  onMove,
  onClose,
}: {
  entries: {clientKey: string; title: string; day: string | null}[];
  days: string[];
  onMove: (clientKey: string, day: string) => void;
  onClose: () => void;
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const selected = entries.find(entry => entry.clientKey === selectedKey);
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
    >
      <Text fontSize="$5" fontWeight="600">
        {selected ? `Move “${selected.title}” to…` : 'Move to day…'}
      </Text>
      {!selected
        ? entries.map(entry => (
            <Pressable
              key={entry.clientKey}
              accessibilityRole="button"
              accessibilityLabel={`Move ${entry.title} to another day`}
              onPress={() => {
                setSelectedKey(entry.clientKey);
              }}
            >
              <Text paddingVertical="$2">
                {entry.title}
                {entry.day ? ` · ${entry.day}` : ''}
              </Text>
            </Pressable>
          ))
        : days.map(day => (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`Move ${selected.title} to ${day}`}
              disabled={day === selected.day}
              onPress={() => {
                onMove(selected.clientKey, day);
              }}
            >
              <Text paddingVertical="$2">
                {day}
                {day === selected.day ? ' (current day)' : ''}
              </Text>
            </Pressable>
          ))}
      {entries.length === 0 ? <Text>No entries to move.</Text> : null}
      {selected && days.length === 0 ? (
        <Text>No other days in this plan.</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancel moving"
        onPress={onClose}
      >
        <Text paddingVertical="$2">Cancel</Text>
      </Pressable>
    </YStack>
  );
};
