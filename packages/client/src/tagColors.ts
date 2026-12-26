import {tagColorNames, warmHarvestTagColors} from '@spudly/ui/themes/tagColors';

/**
 * Tag colors cross the DS boundary as NAMES (@spudly/ui 1.15.0, DS #207):
 * stored hexes convert via the DS `tagColorNameForHex` at the host
 * boundary, while the API keeps storing hexes. The Warm Harvest token
 * values are the legacy palette verbatim, so a name's hex is
 * `warmHarvestTagColors[name]`; this list is those hexes in display
 * order, kept for create calls and palette-pinning tests.
 */
export const TAG_COLOR_OPTIONS = tagColorNames.map(
  name => warmHarvestTagColors[name],
);

/** The DS swatch options for the tags form: the twelve color names. */
export const TAG_COLOR_NAME_OPTIONS = [...tagColorNames];
