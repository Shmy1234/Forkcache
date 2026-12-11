import js from "@eslint/js";
import ts from "typescript-eslint";
import globals from "globals";

export default ts.config(
  { ignores: ["dist/**", "artifacts/**", "node_modules/**"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ["web/**/*.{ts,tsx}", "tools/**/*.mjs", "*.ts", "*.js"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
);
