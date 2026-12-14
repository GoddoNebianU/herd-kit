export type LocaleId = string;

/** One locale's flat message table, e.g. `{ "menu.play": "PLAY" }`. */
export type Catalog = Record<string, string>;

export type Catalogs = Record<LocaleId, Catalog>;

export type Params = Record<string, string | number>;

export type IssueKind =
  | "missing-key"
  | "extra-key"
  | "placeholder-mismatch"
  | "empty-value"
  | "not-a-string";

export interface ValidationIssue {
  kind: IssueKind;
  locale: LocaleId;
  key: string;
  detail: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
}
