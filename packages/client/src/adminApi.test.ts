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

  test('generateAllImages posts to the backfill-all endpoint (#903)', async () => {
    const {fetch, admin} = makeApi();
    await admin.generateAllImages();
    expect(fetch).toHaveBeenCalledWith('/admin/data-quality/generate-images', {
      method: 'POST',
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
