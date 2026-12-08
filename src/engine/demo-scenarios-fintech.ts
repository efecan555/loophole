import type { DemoScenario, PolicyModel } from "./types";

const VOUCHER_VARS: PolicyModel["variables"] = {
  cash: { initial: 100, min: 0, max: 10000, unit: "$", isValueAsset: true },
  vouchers: { initial: 0, min: 0, max: 50, unit: "voucher", isValueAsset: false },
  points: { initial: 0, min: 0, max: 50000, unit: "pts", isValueAsset: false },
};

const VOUCHER_FLOWS: PolicyModel["legitimateFlows"] = [
  {
    id: "normal-points-cashback",
    label: "Customer buys 2 vouchers and redeems 1,000 pts for $10 cashback",
    actionSequence: ["buy_voucher", "buy_voucher", "redeem_points"],
    expectedCheck: [
      { var: "vouchers", op: "==", value: 2 },
      { var: "points", op: "==", value: 0 },
      { var: "cash", op: "==", value: 10 },
    ],
  },
  {
    id: "unused-voucher-refund",
    label: "Customer buys 1 voucher and refunds it before spending points",
    actionSequence: ["buy_voucher", "refund_voucher"],
    expectedCheck: [
      { var: "cash", op: "==", value: 100 },
      { var: "vouchers", op: "==", value: 0 },
    ],
  },
];

const VOUCHER_SHARED_ACTIONS: PolicyModel["actions"] = [
  {
    id: "buy_voucher",
    label: "Buy $50 Voucher (+500 pts)",
    clauseRef: "C1",
    conditions: [{ var: "cash", op: ">=", value: 50 }],
    effects: [
      { var: "cash", op: "sub", value: 50 },
      { var: "vouchers", op: "add", value: 1 },
      { var: "points", op: "add", value: 500 },
    ],
  },
  {
    id: "redeem_points",
    label: "Redeem 1,000 pts -> $10 Cashback",
    clauseRef: "C3",
    conditions: [{ var: "points", op: ">=", value: 1000 }],
    effects: [
      { var: "points", op: "sub", value: 1000 },
      { var: "cash", op: "add", value: 10 },
    ],
  },
];

export const VOUCHER_CHURN_DEMO: DemoScenario = {
  id: "voucher-points-churn",
  code: "03",
  title: "Voucher Points Churn",
  domain: "Fintech",
  subtitle: "Refundable $50 voucher grants 500 pts without clawback -> $10 cash loop",
  clauses: [
    { ref: "C1", text: "Customers may purchase a $50 refundable store voucher and earn 500 loyalty points." },
    { ref: "C2", text: "Unused store vouchers can be refunded at any time for the full $50 cash value." },
    { ref: "C3", text: "Every 1,000 loyalty points may be redeemed for $10 instant cashback." },
  ],
  model: {
    variables: VOUCHER_VARS,
    actions: [
      ...VOUCHER_SHARED_ACTIONS,
      {
        id: "refund_voucher",
        label: "Refund Voucher (+$50, Points Kept)",
        clauseRef: "C2",
        conditions: [{ var: "vouchers", op: ">=", value: 1 }],
        effects: [
          { var: "vouchers", op: "sub", value: 1 },
          { var: "cash", op: "add", value: 50 },
        ],
      },
    ],
    legitimateFlows: VOUCHER_FLOWS,
  },
  patch: {
    clauseRef: "C4",
    replacesClauseRef: "C2",
    text: "Amendment: Refunding a $50 voucher deducts 500 loyalty points and is blocked if the account holds fewer than 500 points.",
    summary: "Enforces 500-point clawback precondition on voucher refunds.",
    patchedModel: {
      variables: VOUCHER_VARS,
      actions: [
        ...VOUCHER_SHARED_ACTIONS,
        {
          id: "refund_voucher",
          label: "Refund Voucher (+$50, -500 pts)",
          clauseRef: "C4",
          conditions: [
            { var: "vouchers", op: ">=", value: 1 },
            { var: "points", op: ">=", value: 500 },
          ],
          effects: [
            { var: "vouchers", op: "sub", value: 1 },
            { var: "points", op: "sub", value: 500 },
            { var: "cash", op: "add", value: 50 },
          ],
        },
      ],
      legitimateFlows: VOUCHER_FLOWS,
    },
  },
};

export const SUBJECTIVE_POLICY_DEMO: DemoScenario = {
  id: "subjective-policy",
  code: "04",
  title: "Subjective Policy",
  domain: "Edge Case · Refusal",
  subtitle: "Honest formal boundary: rejects discretionary and calendar-time legal prose",
  clauses: [
    { ref: "C1", text: "Members may purchase an annual access pass for $40." },
    {
      ref: "C2",
      text: "Refunds are allowed for reasonable cause at manager discretion within 14 business days.",
      unmodelable: true,
    },
    {
      ref: "C3",
      text: "Good-faith disputes may receive courtesy credits as deemed appropriate by support.",
      unmodelable: true,
    },
  ],
  model: {
    variables: {
      cash: { initial: 100, min: 0, max: 1000, unit: "$", isValueAsset: true },
      pass: { initial: 0, min: 0, max: 10, unit: "pass", isValueAsset: false },
    },
    actions: [],
    legitimateFlows: [],
    unmodelableClauses: [
      {
        text: "Refunds are allowed for reasonable cause at manager discretion within 14 business days.",
        reason:
          "Subjective legal criteria ('reasonable cause', 'manager discretion') and calendar-time bounds ('14 business days') cannot be encoded as deterministic state transitions.",
      },
      {
        text: "Good-faith disputes may receive courtesy credits as deemed appropriate by support.",
        reason:
          "Unbounded discretionary awards ('good-faith', 'deemed appropriate') lack a numeric precondition or fixed effect.",
      },
    ],
  },
};
