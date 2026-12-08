// Digital Asset Links (#823): Android password managers offer the
// saved eciperay.com credential inside the app only when the site
// declares its association with the Android app at
// /.well-known/assetlinks.json. The fingerprint is the Play App
// Signing key's SHA-256 (the key Play signs the distributed app
// with, not the upload key) — public by design, since Google
// publishes it in Play Console for exactly this declaration.
export const ANDROID_APP_PACKAGE_NAME = 'com.eciperay';

export const PLAY_APP_SIGNING_SHA256_CERT_FINGERPRINT =
  '05:A9:8F:18:C7:85:B3:03:5D:FE:BB:07:F2:5A:60:37:80:12:0C:7D:E8:E7:46:95:02:9B:88:87:4B:F2:2F:7C';

export type AssetLinksStatement = {
  relation: string[];
  target: {
    namespace: string;
    package_name: string;
    sha256_cert_fingerprints: string[];
  };
};

export const buildAssetLinks = (): AssetLinksStatement[] => [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: ANDROID_APP_PACKAGE_NAME,
      sha256_cert_fingerprints: [PLAY_APP_SIGNING_SHA256_CERT_FINGERPRINT],
    },
  },
];
