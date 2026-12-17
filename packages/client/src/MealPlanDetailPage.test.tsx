import {fireEvent, screen} from '@testing-library/react';

import {renderWithProviders} from './test/pageTestUtils.js';
import {mealPlanDetailFixture} from './mealPlanDetailFixtures.js';
import {
  MealPlanDetailPage,
  type MealPlanDetailPageDay,
  type MealPlanDetailPageEntry,
  type MealPlanDetailPageProps,
} from './MealPlanDetailPage.js';

const fixture = mealPlanDetailFixture;

const noop = () => {
  /* noop */
};

const baseProps: MealPlanDetailPageProps = {
  ...fixture.weekProps,
  entries: fixture.entries,
};

// Dedicated tests for the migrated MealPlanDetailPage host module (#1012, DS
// #1137; per DS #1103 the page has its own test file), written directly in the
// client package's Jest setup (renderWithProviders from pageTestUtils, jest-dom
// matchers): the host module renders the DS page view with the props passed
// straight through — the plan title, notes, date range, and nutrition line, the
// goals section's rows, the Shopping list / Edit href links, entry rows in host
// order with the unavailable entry suffixed and non-link, the weekly-totals
// band only when the prop is supplied, the bare Entries section for an
// entry-less plan, the undo notice, and the loading skeleton with no real plan
// content.

// The hosts' plan queries, inline editing, and drag bindings stay covered by
// web's MealPlanDetailPage tests and native's MealPlanDetailView /
// MealPlanDetailScreen tests.
describe('MealPlanDetailPage', () => {
  test('renders title, notes, date range, and nutrition, then the goals rows', async () => {
    await renderWithProviders(<MealPlanDetailPage {...baseProps} />);
    expect(screen.getByText('This week')).toBeInTheDocument();
    expect(
      screen.getByText('Family dinners — keep weeknights simple.'),
    ).toBeInTheDocument();
    expect(screen.getByText('2026-10-19 – 2026-10-25')).toBeInTheDocument();
    expect(
      screen.getByText('Plan total: 2,140 cal · Protein 118 g'),
    ).toBeInTheDocument();
    expect(screen.getByText('1850 / 2000 · On track')).toBeInTheDocument();
    expect(screen.getByText('118 / 120 · On track')).toBeInTheDocument();
    expect(screen.getByText('62 / 60 · Above goal')).toBeInTheDocument();
  });

  test('renders the Shopping list and Edit links with their hrefs', async () => {
    await renderWithProviders(<MealPlanDetailPage {...baseProps} />);
    expect(screen.getByRole('link', {name: 'Shopping list'})).toHaveAttribute(
      'href',
      '/meal-plans/this-week/shopping-list',
    );
    expect(screen.getByRole('link', {name: 'Edit'})).toHaveAttribute(
      'href',
      '/meal-plans/this-week/edit',
    );
  });

  test('renders entry rows as links; the unavailable entry is suffixed and not a link', async () => {
    await renderWithProviders(<MealPlanDetailPage {...baseProps} />);
    expect(screen.getByRole('link', {name: /Sunday Dinner/})).toHaveAttribute(
      'href',
      '/meals/meal-sunday-dinner',
    );
    expect(screen.getByRole('link', {name: /Test Recipe/})).toHaveAttribute(
      'href',
      '/recipes/recipe-test',
    );
    expect(
      screen.getByText('Shared Pasta Bake (unavailable)'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', {name: /Shared Pasta Bake/}),
    ).not.toBeInTheDocument();
  });

  test('renders the weekly-totals band only when the prop is supplied', async () => {
    const bare = await renderWithProviders(
      <MealPlanDetailPage {...baseProps} />,
    );
    expect(screen.queryByText('Weekly totals')).not.toBeInTheDocument();
    expect(screen.queryByText('12,950 cal')).not.toBeInTheDocument();
    bare.unmount();
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weeklyTotals={fixture.weeklyTotals}
      />,
    );
    expect(screen.getByText('Weekly totals')).toBeInTheDocument();
    expect(screen.getByText('12,950 cal')).toBeInTheDocument();
    expect(screen.getByText('1,850 cal / day')).toBeInTheDocument();
  });

  test('renders the bare Entries section for an entry-less plan', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        entries={[]}
      />,
    );
    expect(screen.getByText('Entries')).toBeInTheDocument();
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
  });

  test('renders the undo notice message when the host passes one', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        undoNotice={{
          message: 'Deleted “Sunday Dinner”',
          actionLabel: 'Undo',
          actionAccessibilityLabel: 'Undo the last meal plan edit',
          dismissLabel: 'Dismiss',
          dismissAccessibilityLabel: 'Dismiss the undo message',
        }}
        onUndo={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.getByText('Deleted “Sunday Dinner”')).toBeInTheDocument();
  });

  test('loading renders the skeleton with no real plan content', async () => {
    await renderWithProviders(<MealPlanDetailPage state="loading" />);
    expect(screen.queryByText('This week')).not.toBeInTheDocument();
    expect(screen.queryByText('Sunday Dinner')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Family dinners — keep weeknights simple.'),
    ).not.toBeInTheDocument();
  });
});

// Interaction + variant coverage for the inlined view (fix round on PR
// #1231): the copied view's week/month/day renderings, its editing controls
// and pickers, and its drag/drop render slots — the variants the stories
// exercise — rendered and fired here so the view's own branches are covered
// in this package, as the DS tests pinned them there.
const handlerProps = {
  onAddMealToDay: jest.fn(),
  onAddRecipeToDay: jest.fn(),
  onAddRecipeToMeal: jest.fn(),
  onDeleteEntry: jest.fn(),
  onEntryQuantityChange: jest.fn(),
  onEntryServingsChange: jest.fn(),
  onDeleteMember: jest.fn(),
  onMemberServingsChange: jest.fn(),
  onFocusedDayChange: jest.fn(),
  onMonthChange: jest.fn(),
};

const firstByText = (text: string): HTMLElement => {
  const element = screen.getAllByText(text)[0];
  if (!element) throw new Error(`missing text: ${text}`);
  return element;
};

const entryAt = (index: number): (typeof fixture.entries)[number] => {
  const entry = fixture.entries[index];
  if (!entry) throw new Error(`missing fixture entry ${index}`);
  return entry;
};

const firstEntry = (): (typeof fixture.entries)[number] => entryAt(0);

const monthDay = (
  id: string,
  entries: MealPlanDetailPageEntry[],
): MealPlanDetailPageDay => ({
  id,
  label: id,
  entries,
  dailyTotals: [{label: 'Calories', valueLabel: '1,850 cal'}],
});

describe('MealPlanDetailPage week view', () => {
  test('renders day columns with totals, add actions, and view-day buttons; the actions fire', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        weekView={{days: fixture.weekDays}}
      />,
    );
    expect(screen.getByText('Monday')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Add meal to Monday'}));
    expect(handlerProps.onAddMealToDay).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Add recipe to Monday'}));
    expect(handlerProps.onAddRecipeToDay).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'View Monday on its own'}));
    expect(handlerProps.onFocusedDayChange).toHaveBeenCalledWith('day-monday');
  });

  test('renders an empty day with its no-entries line and drop-target days', async () => {
    const days: MealPlanDetailPageDay[] = [
      {...monthDay('day-empty', []), satietyLabel: undefined},
      {
        ...monthDay('day-target', fixture.entries),
        isDropTarget: true,
        isDropActive: true,
      },
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weekView={{days}}
        renderDayDropTarget={(_day, children) => <>{children}</>}
      />,
    );
    expect(screen.getByText('No entries')).toBeInTheDocument();
  });
});

describe('MealPlanDetailPage editing', () => {
  test('renders members, steppers, and delete actions; the controls fire', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        entries={fixture.editableEntries}
      />,
    );
    expect(
      screen.getByText("Editing this meal updates it everywhere it's used."),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Quantity · Test Recipe',
      }),
    );
    expect(handlerProps.onEntryQuantityChange).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Remove Herb Roast Chicken from Sunday Dinner'}));
    expect(handlerProps.onDeleteMember).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Add recipe to Sunday Dinner'}));
    expect(handlerProps.onAddRecipeToMeal).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Delete meal Sunday Dinner'}));
    expect(handlerProps.onDeleteEntry).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Delete recipe Test Recipe'}));
    expect(handlerProps.onDeleteEntry).toHaveBeenCalledTimes(2);
  });

  test('the servings pill opens its sheet and its steppers fire', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        entries={fixture.editableEntries}
      />,
    );
    fireEvent.click(firstByText('4 cook · 4 eat'));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to cook · Herb Roast Chicken',
      }),
    );
    expect(handlerProps.onMemberServingsChange).toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to eat · Herb Roast Chicken',
      }),
    );
    expect(handlerProps.onMemberServingsChange).toHaveBeenCalledTimes(2);
  });

  test('renders the drag handles and drop targets the host supplies', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        entries={fixture.editableEntries}
        renderEntryDragHandle={(_entry, grip) => <>{grip}</>}
        renderMemberDragHandle={(_entry, _member, grip) => <>{grip}</>}
        renderEntryDropTarget={(_entry, content) => <>{content}</>}
      />,
    );
    expect(screen.getAllByLabelText('Drag to reorder').length).toBeGreaterThan(
      0,
    );
  });

  test('renders member rows without hrefs and entries with filtered subtitles', async () => {
    const entries: MealPlanDetailPageEntry[] = [
      {
        id: 'meal-plain',
        kind: 'meal',
        targetId: 'meal-plain',
        href: '/meals/meal-plain',
        title: 'Plain Meal',
        subtitle: 'Qty 1 · 2 recipes',
        members: [
          {
            id: 'm1',
            targetId: 'r1',
            title: 'Loose Recipe',
            subtitle: 'Qty 1',
          },
          {
            id: 'm2',
            targetId: 'r2',
            title: 'Lost Recipe',
            isUnavailable: true,
          },
          {
            id: 'm3',
            targetId: 'r3',
            href: '/recipes/r3',
            title: 'Gone Recipe',
            isUnavailable: true,
          },
        ],
      },
      {
        id: 'recipe-bare',
        kind: 'recipe',
        targetId: 'recipe-bare',
        href: '/recipes/recipe-bare',
        title: 'Bare Recipe',
        subtitle: '',
      },
    ];
    await renderWithProviders(
      <MealPlanDetailPage {...baseProps} entries={entries} />,
    );
    expect(screen.getByText('Loose Recipe')).toBeInTheDocument();
    expect(screen.getByText('Lost Recipe (unavailable)')).toBeInTheDocument();
  });

  test('renders the editing error when the host reports one', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        editingError="That change could not be saved."
      />,
    );
    expect(screen.getByText('That change could not be saved.')).toBeInTheDocument();
  });
});

describe('MealPlanDetailPage day and month views', () => {
  test('the focused day view navigates through the host handler', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        weekView={{days: fixture.weekDays}}
        focusedDayId="day-tuesday"
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Next day'}));
    expect(handlerProps.onFocusedDayChange).toHaveBeenCalledWith(
      'day-wednesday',
    );
    fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
    expect(handlerProps.onFocusedDayChange).toHaveBeenCalledWith('day-monday');
    fireEvent.click(screen.getByRole('button', {name: 'Show all days'}));
    expect(handlerProps.onFocusedDayChange).toHaveBeenCalledWith(null);
  });

  test('an unknown focused day falls back to the week view', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weekView={{days: fixture.weekDays}}
        focusedDayId="day-nope"
      />,
    );
    expect(screen.getByText('Monday')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Next day'})).not.toBeInTheDocument();
  });

  test('the month view renders cells and its navigation fires; a cell routes to the day view internally', async () => {
    const weeks: MealPlanDetailPageDay[][] = [
      [
        monthDay('oct-1', fixture.entries),
        monthDay('oct-2', []),
        monthDay('oct-3', [
          {...entryAt(2), isDropTarget: true},
        ]),
      ],
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...fixture.monthProps}
        entries={fixture.entries}
        monthView={{label: 'October 2026', weeks}}
        onMonthChange={handlerProps.onMonthChange}
        renderEntryDragHandle={(_entry, grip) => <>{grip}</>}
        renderDayDropTarget={(_day, children) => <>{children}</>}
      />,
    );
    expect(screen.getByText('October 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Previous month'}));
    expect(handlerProps.onMonthChange).toHaveBeenCalledWith('previous');
    fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
    expect(handlerProps.onMonthChange).toHaveBeenCalledWith('next');
    fireEvent.click(screen.getByRole('button', {name: 'View oct-1 on its own'}));
    expect(screen.getByRole('button', {name: 'Next day'})).toBeInTheDocument();
  });

  test('the month view without month navigation renders no month buttons', async () => {
    const weeks: MealPlanDetailPageDay[][] = [
      [monthDay('oct-1', fixture.entries)],
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...fixture.monthProps}
        entries={fixture.entries}
        monthView={{label: 'October 2026', weeks}}
      />,
    );
    expect(
      screen.queryByRole('button', {name: 'Previous month'}),
    ).not.toBeInTheDocument();
  });
});

describe('MealPlanDetailPage pickers, notice, and goals variants', () => {
  test('renders the move trigger and both picker panels', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        moveTrigger={{
          onPress: noop,
          label: 'Move to day…',
          accessibilityLabel: 'Move an entry to another day',
        }}
        entryPicker={{
          title: 'Add a recipe',
          searchText: 'chicken',
          onSearchChange: noop,
          options: [
            {id: 'recipe:x', label: 'Recipe X', accessibilityLabel: 'Add Recipe X'},
          ],
          onSelect: noop,
          onClose: noop,
          closeAccessibilityLabel: 'Cancel adding',
        }}
        movePicker={{
          title: 'Move to…',
          options: [
            {id: 'day:monday', label: 'Monday', accessibilityLabel: 'Move to Monday'},
          ],
          onSelect: noop,
          onClose: noop,
          closeAccessibilityLabel: 'Cancel moving',
        }}
      />,
    );
    expect(screen.getByText('Add a recipe')).toBeInTheDocument();
    expect(screen.getByText('Move to…')).toBeInTheDocument();
  });

  test('renders the bare move trigger without a label', async () => {
    await renderWithProviders(
      <MealPlanDetailPage {...baseProps} moveTrigger={{onPress: noop}} />,
    );
    expect(screen.getByText('Entries')).toBeInTheDocument();
  });

  test('renders the undo notice without handlers and with the default dismiss label', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        undoNotice={{message: 'Deleted an entry', actionLabel: 'Undo'}}
      />,
    );
    expect(screen.getByText('Deleted an entry')).toBeInTheDocument();
  });

  test('goals visibility: shown forces the hint card, hidden suppresses the section', async () => {
    const shown = await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        nutritionGoals={null}
        nutritionLabel={undefined}
        goalsSectionVisibility="shown"
      />,
    );
    expect(
      screen.getByText('Set daily nutrition goals to compare this plan.'),
    ).toBeInTheDocument();
    shown.unmount();
    await renderWithProviders(
      <MealPlanDetailPage {...baseProps} goalsSectionVisibility="hidden" />,
    );
    expect(screen.queryByText('Nutrition goals')).not.toBeInTheDocument();
  });

  test('weekly totals pair averages and render unmatched averages after', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weeklyTotals={{
          totals: [{label: 'Calories', valueLabel: '12,950 cal'}],
          averages: [
            {label: 'Calories', valueLabel: '1,850 cal / day'},
            {label: 'Fiber', valueLabel: '22 g / day'},
          ],
        }}
      />,
    );
    expect(screen.getByText('Calories · Weekly total')).toBeInTheDocument();
    expect(screen.getByText('Fiber · Daily average')).toBeInTheDocument();
  });
});

describe('MealPlanDetailPage entry servings pill and narrow window', () => {
  test('the entry servings pill sheet steppers fire onEntryServingsChange', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        entries={fixture.editableEntries}
      />,
    );
    for (const pill of screen.getAllByText('4 cook · 4 eat')) {
      fireEvent.click(pill);
    }
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Increase Servings to cook · Test Recipe',
      }),
    );
    expect(handlerProps.onEntryServingsChange).toHaveBeenCalled();
  });

});

describe('MealPlanDetailPage branch coverage', () => {
  test('renders servings-only and quantity-only entry controls', async () => {
    const entries: MealPlanDetailPageEntry[] = [
      {
        id: 'recipe-servings-only',
        kind: 'recipe',
        targetId: 'recipe-servings-only',
        href: '/recipes/servings-only',
        title: 'Servings Only',
        subtitle: 'Servings to cook: 2',
        servingsToCook: 2,
      },
      {
        id: 'recipe-quantity-only',
        kind: 'recipe',
        targetId: 'recipe-quantity-only',
        href: '/recipes/quantity-only',
        title: 'Quantity Only',
        subtitle: 'Qty 3',
        quantity: 3,
      },
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...handlerProps}
        entries={entries}
      />,
    );
    expect(screen.getByText('2 cook · 2 eat')).toBeInTheDocument();
  });

  test('renders the add-recipe action without a delete action, and members with surviving subtitles and eat fallback', async () => {
    const entries: MealPlanDetailPageEntry[] = [
      {
        id: 'meal-branches',
        kind: 'meal',
        targetId: 'meal-branches',
        href: '/meals/meal-branches',
        title: 'Branch Meal',
        subtitle: 'Qty 1 · 1 recipes',
        members: [
          {
            id: 'bm1',
            targetId: 'br1',
            href: '/recipes/br1',
            title: 'Branch Recipe',
            subtitle: 'High protein',
            servingsToCook: 3,
          },
        ],
      },
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        entries={entries}
        onAddRecipeToMeal={handlerProps.onAddRecipeToMeal}
        onMemberServingsChange={handlerProps.onMemberServingsChange}
      />,
    );
    expect(screen.getByText('High protein')).toBeInTheDocument();
    expect(screen.getByText('3 cook · 3 eat')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Delete meal Branch Meal'}),
    ).not.toBeInTheDocument();
  });

  test('renders the servings pill without a quantity stepper when no quantity handler is passed', async () => {
    const {onEntryQuantityChange: _dropped, ...noQuantityHandlers} =
      handlerProps;
    const entries: MealPlanDetailPageEntry[] = [
      {
        id: 'qty-no-handler',
        kind: 'recipe',
        title: 'Quantity Without Handler',
        quantity: 3,
        servingsToCook: 2,
        servingsToEat: 2,
        targetId: 'recipe:quantity-without-handler',
        href: '/recipes/quantity-without-handler',
      },
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        {...noQuantityHandlers}
        entries={entries}
      />,
    );
    expect(screen.getByText('2 cook · 2 eat')).toBeInTheDocument();
    expect(
      screen.queryByText('Decrease Quantity · Quantity Without Handler'),
    ).not.toBeInTheDocument();
  });

  test('renders drop-state entry cards in the flat list', async () => {
    const entries: MealPlanDetailPageEntry[] = [
      {...firstEntry(), isDropTarget: true},
      {...entryAt(1), isDropActive: true},
    ];
    await renderWithProviders(
      <MealPlanDetailPage {...baseProps} entries={entries} />,
    );
    expect(screen.getByText('Sunday Dinner')).toBeInTheDocument();
  });

  test('renders a truncated week day, single-handler day actions, and goals without a goals href', async () => {
    const manyEntries = Array.from({length: 6}, (_, i) => ({
      ...entryAt(i % fixture.entries.length),
      id: `many-${i}`,
    }));
    const days: MealPlanDetailPageDay[] = [
      {id: 'day-many', label: 'Manyday', entries: manyEntries, dailyTotals: []},
    ];
    const first = await renderWithProviders(
      <MealPlanDetailPage
        {...fixture.weekShellProps}
        entries={fixture.entries}
        nutritionGoals={fixture.goals}
        weekView={{days}}
        onAddMealToDay={handlerProps.onAddMealToDay}
      />,
    );
    expect(screen.getByText('Nutrition goals')).toBeInTheDocument();
    first.unmount();
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weekView={{days}}
        onAddRecipeToDay={handlerProps.onAddRecipeToDay}
      />,
    );
    expect(screen.getByText('Manyday')).toBeInTheDocument();
  });

  test('renders a ready plan without a date range label', async () => {
    const {dateRangeLabel: _dropped, ...shellProps} = fixture.weekShellProps;
    await renderWithProviders(
      <MealPlanDetailPage {...shellProps} entries={fixture.entries} />,
    );
    expect(screen.getByText('This week')).toBeInTheDocument();
  });

  test('weekly totals render a total with no matching average', async () => {
    await renderWithProviders(
      <MealPlanDetailPage
        {...baseProps}
        weeklyTotals={{
          totals: [
            {label: 'Calories', valueLabel: '12,950 cal'},
            {label: 'Fiber', valueLabel: '154 g'},
          ],
          averages: [{label: 'Calories', valueLabel: '1,850 cal / day'}],
        }}
      />,
    );
    expect(screen.getByText('Fiber · Weekly total')).toBeInTheDocument();
  });

  test('the month view renders dated and drop-state days and an empty week row', async () => {
    const weeks: MealPlanDetailPageDay[][] = [
      [
        {
          ...monthDay('nov-1', [
            {...firstEntry(), isDropActive: true},
            ...fixture.entries.slice(1),
            ...Array.from({length: 4}, (_, i) => ({
              ...firstEntry(),
              id: `nov-extra-${i}`,
            })),
          ]),
          dateLabel: '2026-11-01',
          isDropTarget: true,
          isDropActive: true,
        },
      ],
      [],
    ];
    await renderWithProviders(
      <MealPlanDetailPage
        {...fixture.monthProps}
        entries={fixture.entries}
        monthView={{label: 'November 2026', weeks}}
      />,
    );
    expect(screen.getByText('November 2026')).toBeInTheDocument();
  });
});

describe('MealPlanDetailPage narrow viewport', () => {
  test('below the tablet breakpoint the week collapses to a single day with day navigation', async () => {
    Object.defineProperty(document.documentElement, 'clientWidth', {
      value: 500,
      configurable: true,
    });
    try {
      await renderWithProviders(
        <MealPlanDetailPage
          {...fixture.weekShellProps}
          entries={fixture.entries}
          weekView={{days: fixture.weekDays}}
        />,
      );
      fireEvent(window, new Event('resize'));
      expect(
        await screen.findByRole('button', {name: 'Next day'}),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', {name: 'Show all days'}),
      ).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(document.documentElement, 'clientWidth', {
        value: 0,
        configurable: true,
      });
      fireEvent(window, new Event('resize'));
    }
  });
});
