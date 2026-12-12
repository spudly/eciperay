import {createAdminApi} from './adminApi.js';

describe('createAdminApi', () => {
  const makeApi = () => {
    const fetch = jest.fn().mockResolvedValue({});
    return {fetch, admin: createAdminApi({fetch})};
  };

  test('dataQuality fetches the aggregate queue', async () => {
    const {fetch, admin} = makeApi();
    await admin.dataQuality();
    expect(fetch).toHaveBeenCalledWith('/admin/data-quality');
  });

  test('actions post to the per-recipe admin endpoints', async () => {
    const {fetch, admin} = makeApi();
    await admin.generateImage('r1');
    expect(fetch).toHaveBeenCalledWith(
      '/admin/data-quality/r1/generate-image',
      {method: 'POST'},
    );
    await admin.runLinking('r1');
    expect(fetch).toHaveBeenCalledWith(
      '/admin/data-quality/r1/link-ingredients',
      {method: 'POST'},
    );
    await admin.reword('r1');
    expect(fetch).toHaveBeenCalledWith('/admin/data-quality/r1/reword', {
      method: 'POST',
    });
    await admin.makePublic('r1');
    expect(fetch).toHaveBeenCalledWith('/admin/data-quality/r1/make-public', {
      method: 'POST',
    });
  });

  test('nutrition match actions post to the matching endpoints (#1051)', async () => {
    const {fetch, admin} = makeApi();
    await admin.confirmNutritionMatch('n1', 'c1');
    expect(fetch).toHaveBeenCalledWith(
      '/admin/data-quality/nutrition-matches/n1/confirm',
      {method: 'POST', body: JSON.stringify({candidateId: 'c1'})},
    );
    await admin.rejectNutritionMatch('n1');
    expect(fetch).toHaveBeenCalledWith(
      '/admin/data-quality/nutrition-matches/n1/reject',
      {method: 'POST'},
    );
  });

  test('generateAllImages posts to the backfill-all endpoint (#903)', async () => {
    const {fetch, admin} = makeApi();
    await admin.generateAllImages();
    expect(fetch).toHaveBeenCalledWith('/admin/data-quality/generate-images', {
      method: 'POST',
    });
  });

  test('users fetches the list endpoint, with and without params (#978)', async () => {
    const {fetch, admin} = makeApi();
    await admin.users();
    expect(fetch).toHaveBeenCalledWith('/admin/users');
    await admin.users({search: 'mel', page: 2, pageSize: 5});
    expect(fetch).toHaveBeenCalledWith(
      '/admin/users?search=mel&page=2&pageSize=5',
    );
    await admin.users({search: 'mel'});
    expect(fetch).toHaveBeenCalledWith('/admin/users?search=mel');
  });

  test('role toggles post the boolean value to the per-role endpoints (#978)', async () => {
    const {fetch, admin} = makeApi();
    await admin.setAdminRole('u1', true);
    expect(fetch).toHaveBeenCalledWith('/admin/users/u1/admin', {
      method: 'POST',
      body: JSON.stringify({value: true}),
    });
    await admin.setQaRole('u1', false);
    expect(fetch).toHaveBeenCalledWith('/admin/users/u1/internal-test', {
      method: 'POST',
      body: JSON.stringify({value: false}),
    });
  });

  test('deleteUser deletes without a body by default and with confirmRealContent when set (#1052)', async () => {
    const {fetch, admin} = makeApi();
    await admin.deleteUser('u1');
    expect(fetch).toHaveBeenCalledWith('/admin/users/u1', {
      method: 'DELETE',
    });
    await admin.deleteUser('u1', {});
    expect(fetch).toHaveBeenCalledWith('/admin/users/u1', {
      method: 'DELETE',
    });
    await admin.deleteUser('u1', {confirmRealContent: true});
    expect(fetch).toHaveBeenCalledWith('/admin/users/u1', {
      method: 'DELETE',
      body: JSON.stringify({confirmRealContent: true}),
    });
    await admin.deleteUser('u1', {confirmRealContent: false});
    expect(fetch).toHaveBeenCalledWith('/admin/users/u1', {
      method: 'DELETE',
    });
  });

  test('setProvenance posts the provenance record', async () => {
    const {fetch, admin} = makeApi();
    await admin.setProvenance('r1', {source: 'unknown', detail: null});
    expect(fetch).toHaveBeenCalledWith('/admin/data-quality/r1/provenance', {
      method: 'POST',
      body: JSON.stringify({source: 'unknown', detail: null}),
    });
  });
});
