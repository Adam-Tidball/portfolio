/**
 * Claims about Adam, and the record they are checked against.
 *
 * The drafts are written by hand to stand in for what a language model might
 * say. The check is real: a claim is only shown as true if the record holds
 * the same value, and a claim with nothing in the record is not shown at all.
 */

/** Whole years since a month, so the claim stays right as time passes. */
export function yearsSince(year: number, month: number, now = new Date()) {
  return Math.floor(((now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month)) / 12);
}

type Entry = { value: number; big: (n: number) => string; says: string; source: string; evidence: string };

export const RECORD: Record<string, Entry> = {
  opensport: {
    value: yearsSince(2024, 12),
    big: (n) => `${n} years`,
    says: "building a sports performance platform at OpenSport",
    source: "started December 2024",
    evidence: "opensport december 2024 to present data pipelines quality checks alerts services interfaces ",
  },
  team: {
    value: 12,
    big: (n) => `team of ${n}`,
    says: "built a marketplace, and I built its recommender",
    source: "UVic marketplace project",
    evidence: "uvic marketplace recommender python pytorch docker fastapi vectors agile ",
  },
  coops: {
    value: 3,
    big: (n) => `${n} co-ops`,
    says: "before I graduated",
    source: "Wenco 2021, NFTs For Charity 2022, BC Investment Management 2023",
    evidence: "wenco 2021 nfts for charity 2022 bc investment management 2023 ",
  },
};

export type Claim = { key: string; value: number; big?: string; draft: string };

export const CLAIMS: Claim[] = [
  { key: "opensport", value: RECORD.opensport.value, draft: "Adam has spent 2 years at OpenSport." },
  { key: "team", value: 12, draft: "Adam worked in a team of 12." },
  { key: "rank", value: 1, big: "top 1%", draft: "Adam is in the top 1% of engineers." },
  { key: "coops", value: 5, draft: "Adam did 5 co-ops." },
  { key: "opensport", value: 10, draft: "Adam has spent 10 years at OpenSport." },
];

export type Verdict = { ok: boolean; entry: Entry | null };

export function check(claim: Claim): Verdict {
  const entry = RECORD[claim.key] ?? null;
  return { ok: !!entry && entry.value === claim.value, entry };
}
