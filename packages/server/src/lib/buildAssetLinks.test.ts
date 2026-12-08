import {
  ANDROID_APP_PACKAGE_NAME,
  buildAssetLinks,
  PLAY_APP_SIGNING_SHA256_CERT_FINGERPRINT,
} from './buildAssetLinks.js';

describe('buildAssetLinks', () => {
  test('declares the Android app with the Play App Signing fingerprint', () => {
    expect(buildAssetLinks()).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.eciperay',
          sha256_cert_fingerprints: [
            '05:A9:8F:18:C7:85:B3:03:5D:FE:BB:07:F2:5A:60:37:80:12:0C:7D:E8:E7:46:95:02:9B:88:87:4B:F2:2F:7C',
          ],
        },
      },
    ]);
    expect(ANDROID_APP_PACKAGE_NAME).toBe('com.eciperay');
    expect(PLAY_APP_SIGNING_SHA256_CERT_FINGERPRINT).toMatch(
      /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/,
    );
  });
});
