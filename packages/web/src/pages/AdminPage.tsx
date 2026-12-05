import {useLingui} from '@lingui/react';
import {Link} from 'react-router-dom';

/**
 * Admin section landing page (#842): the top-nav Admin link lands
 * here, and the page links on to each admin section. It sits behind
 * AdminGuard like every admin route, so only admins ever render it.
 */
export const AdminPage = () => {
  const {i18n} = useLingui();

  return (
    <main>
      <h1>{i18n._({id: 'admin.title', message: 'Admin'})}</h1>
      <ul>
        <li>
          <Link to="/tags">
            {i18n._({id: 'admin.tagsLabel', message: 'Tags'})}
          </Link>{' '}
          {i18n._({
            id: 'admin.tagsDescription',
            message: 'Manage the tags recipes are organized with.',
          })}
        </li>
        <li>
          <Link to="/admin/data-quality">
            {i18n._({id: 'admin.dataQualityLabel', message: 'Data Quality'})}
          </Link>{' '}
          {i18n._({
            id: 'admin.dataQualityDescription',
            message:
              'Work the queue of recipes with missing data or warnings.',
          })}
        </li>
      </ul>
    </main>
  );
};
