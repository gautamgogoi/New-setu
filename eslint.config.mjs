import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

/**
 * Next 16 ships its ESLint presets as native flat configs, so they are used
 * directly. The old FlatCompat bridge is not used because it crashes with a
 * circular structure error on the `eslint-plugin-react` plugin object.
 */
const eslintConfig = [
  {
    ignores: [
      ".next/",
      "next-env.d.ts",
      "node_modules/",
      ".release/",
      // The Laravel application is not part of the Next.js bundle. Its vendor
      // folder ships prebuilt JavaScript that is not our source.
      "backend/vendor/",
      "backend/node_modules/",
      "backend/storage/",
      "backend/public/build/",
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
];

export default eslintConfig;
