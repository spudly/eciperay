import type {FC} from 'react';
import {HomePage as HomePageView} from '@spudly/ui/pages';
import type {HomePageProps} from '@spudly/ui/pages';

// Every DS page type is re-exported here so the host modules
// that consume them — native's HomeScreen, the page's
// dedicated test, the story fixtures, and the stories — take
// them from @eciperay/client instead of @spudly/ui directly.
export type {HomePageCookLogForm, HomePageCookLogFormValues, HomePageProps, HomePageRecipe} from '@spudly/ui/pages';

/**
 * HomePage (#1001, DS #1137 migration): Eciperay's home view — the hero
 * heading and subtitle, the three navigation actions (browse / add /
 * shared-with-me), and the recently-viewed recipe list with its loading
 * skeleton and empty states. This is the page's ONLY host module, in
 * @eciperay/client, so native's HomeScreen renders it from there (web's `/`
 * route renders the unified landing page since #832). It delegates to the
 * DS-exported view, passing every prop through and re-exporting its types.
 */
export const HomePage: FC<HomePageProps> = (props) => {
  return <HomePageView {...props} />;
};
