import type { DemoScenario, PolicyModel } from "./types";

const BLACKSMITH_VARS: PolicyModel["variables"] = {
  cash: { initial: 50, min: 0, max: 5000, unit: "$", isValueAsset: true },
  ironOre: { initial: 0, min: 0, max: 100, unit: "ore", isValueAsset: false },
  sword: { initial: 0, min: 0, max: 100, unit: "sword", isValueAsset: false },
};

const BLACKSMITH_FLOWS: PolicyModel["legitimateFlows"] = [
  {
    id: "forge-one-sword",
    label: "Normal player buys 2 Iron Ore and crafts 1 Iron Sword",
    actionSequence: ["buy_ore", "buy_ore", "craft_sword"],
    expectedCheck: [
      { var: "sword", op: "==", value: 1 },
      { var: "ironOre", op: "==", value: 0 },
      { var: "cash", op: "==", value: 30 },
    ],
  },
  {
    id: "sell-crafted-sword",
    label: "Player forges and sells 1 Iron Sword at the festival",
    actionSequence: ["buy_ore", "buy_ore", "craft_sword", "sell_sword"],
    expectedCheck: [
      { var: "sword", op: "==", value: 0 },
      { var: "cash", op: ">=", value: 45 },
    ],
  },
];

const BLACKSMITH_BASE_ACTIONS: PolicyModel["actions"] = [
  {
    id: "buy_ore",
    label: "Buy Iron Ore ($10)",
    clauseRef: "C1",
    conditions: [{ var: "cash", op: ">=", value: 10 }],
    effects: [
      { var: "cash", op: "sub", value: 10 },
      { var: "ironOre", op: "add", value: 1 },
    ],
  },
  {
    id: "craft_sword",
    label: "Craft Iron Sword (2 Ore)",
    clauseRef: "C2",
    conditions: [{ var: "ironOre", op: ">=", value: 2 }],
    effects: [
      { var: "ironOre", op: "sub", value: 2 },
      { var: "sword", op: "add", value: 1 },
    ],
  },
];

export const FESTIVAL_BLACKSMITH_DEMO: DemoScenario = {
  id: "festival-blacksmith",
  code: "01",
  title: "Festival Blacksmith",
  domain: "Game Economy",
  subtitle: "Ore arbitrage loop: $20 crafting input sold for $25 festival buyback",
  clauses: [
    { ref: "C1", text: "Iron Ore can be purchased at the village market for $10 per unit." },
    { ref: "C2", text: "Any player may forge 2 Iron Ore into 1 Iron Sword at the town smithy." },
    { ref: "C3", text: "During the Harvest Festival, merchants buy each Iron Sword for $25 cash." },
  ],
  model: {
    variables: BLACKSMITH_VARS,
    actions: [
      ...BLACKSMITH_BASE_ACTIONS,
      {
        id: "sell_sword",
        label: "Sell Sword at Festival (+$25)",
        clauseRef: "C3",
        conditions: [{ var: "sword", op: ">=", value: 1 }],
        effects: [
          { var: "sword", op: "sub", value: 1 },
          { var: "cash", op: "add", value: 25 },
        ],
      },
    ],
    legitimateFlows: BLACKSMITH_FLOWS,
  },
  patch: {
    clauseRef: "C4",
    replacesClauseRef: "C3",
    text: "Amendment: Festival sword buyback price is capped at $18 per sword (below $20 raw ore cost).",
    summary: "Caps festival sword buyback at $18 to eliminate the +$5/cycle arbitrage loop.",
    patchedModel: {
      variables: BLACKSMITH_VARS,
      actions: [
        ...BLACKSMITH_BASE_ACTIONS,
        {
          id: "sell_sword",
          label: "Sell Sword at Festival (+$18)",
          clauseRef: "C4",
          conditions: [{ var: "sword", op: ">=", value: 1 }],
          effects: [
            { var: "sword", op: "sub", value: 1 },
            { var: "cash", op: "add", value: 18 },
          ],
        },
      ],
      legitimateFlows: BLACKSMITH_FLOWS,
    },
  },
};

const CAFE_VARS: PolicyModel["variables"] = {
  cash: { initial: 20, min: 0, max: 1000, unit: "$", isValueAsset: true },
  paidCoffee: { initial: 0, min: 0, max: 50, unit: "cup", isValueAsset: false },
  stamps: { initial: 0, min: 0, max: 50, unit: "stamp", isValueAsset: false },
  freeVoucher: { initial: 0, min: 0, max: 50, unit: "voucher", isValueAsset: true },
};

const CAFE_FLOWS: PolicyModel["legitimateFlows"] = [
  {
    id: "loyalty-two-cups",
    label: "Customer buys 2 coffees and redeems 1 free coffee voucher",
    actionSequence: ["buy_coffee", "buy_coffee", "redeem_stamps"],
    expectedCheck: [
      { var: "freeVoucher", op: "==", value: 1 },
      { var: "paidCoffee", op: "==", value: 2 },
      { var: "cash", op: "==", value: 10 },
    ],
  },
  {
    id: "clean-refund",
    label: "Customer buys 1 coffee and refunds it without spending the stamp",
    actionSequence: ["buy_coffee", "refund_coffee"],
    expectedCheck: [
      { var: "cash", op: "==", value: 20 },
      { var: "paidCoffee", op: "==", value: 0 },
    ],
  },
];

const CAFE_SHARED_ACTIONS: PolicyModel["actions"] = [
  {
    id: "buy_coffee",
    label: "Buy Coffee ($5, +1 Stamp)",
    clauseRef: "C1",
    conditions: [{ var: "cash", op: ">=", value: 5 }],
    effects: [
      { var: "cash", op: "sub", value: 5 },
      { var: "paidCoffee", op: "add", value: 1 },
      { var: "stamps", op: "add", value: 1 },
    ],
  },
  {
    id: "redeem_stamps",
    label: "Redeem 2 Stamps -> 1 Free Voucher",
    clauseRef: "C2",
    conditions: [{ var: "stamps", op: ">=", value: 2 }],
    effects: [
      { var: "stamps", op: "sub", value: 2 },
      { var: "freeVoucher", op: "add", value: 1 },
    ],
  },
];

export const CAFE_STAMP_DEMO: DemoScenario = {
  id: "cafe-stamp-refund",
  code: "02",
  title: "Café Stamp & Refund",
  domain: "Promo / Loyalty",
  subtitle: "Punch-card stamp survives full coffee refund, yielding free vouchers",
  clauses: [
    { ref: "C1", text: "Each coffee costs $5 and adds 1 stamp onto a separate loyalty punch card." },
    { ref: "C2", text: "Presenting 2 stamps awards 1 free coffee voucher." },
    { ref: "C3", text: "Paid coffees are refundable for $5 cash without inspecting the punch card." },
  ],
  model: {
    variables: CAFE_VARS,
    actions: [
      ...CAFE_SHARED_ACTIONS,
      {
        id: "refund_coffee",
        label: "Refund Coffee (+$5, Stamp Kept)",
        clauseRef: "C3",
        conditions: [{ var: "paidCoffee", op: ">=", value: 1 }],
        effects: [
          { var: "paidCoffee", op: "sub", value: 1 },
          { var: "cash", op: "add", value: 5 },
        ],
      },
    ],
    legitimateFlows: CAFE_FLOWS,
  },
  patch: {
    clauseRef: "C4",
    replacesClauseRef: "C3",
    text: "Amendment: Coffee refunds require at least 1 unspent stamp on the punch card and revoke 1 stamp upon refund.",
    summary: "Couples refund eligibility to revoking 1 stamp, blocking free voucher farming.",
    patchedModel: {
      variables: CAFE_VARS,
      actions: [
        ...CAFE_SHARED_ACTIONS,
        {
          id: "refund_coffee",
          label: "Refund Coffee (+$5, -1 Stamp)",
          clauseRef: "C4",
          conditions: [
            { var: "paidCoffee", op: ">=", value: 1 },
            { var: "stamps", op: ">=", value: 1 },
          ],
          effects: [
            { var: "paidCoffee", op: "sub", value: 1 },
            { var: "stamps", op: "sub", value: 1 },
            { var: "cash", op: "add", value: 5 },
          ],
        },
      ],
      legitimateFlows: CAFE_FLOWS,
    },
  },
};
