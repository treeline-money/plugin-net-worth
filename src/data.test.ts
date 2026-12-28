import { describe, expect, it } from "vitest";
import { computeTotals, loadAccounts, totalsByCurrency } from "./data";
import { currencyName } from "./format";
import type { AccountWithSeries } from "./types";
import type { PluginSDK } from "@treeline-money/plugin-sdk";

const account = (
  currency: string,
  balance: number,
  cat: AccountWithSeries["cat"] = "cash",
): AccountWithSeries => ({
  account_id: `${currency}${balance}`,
  name: "",
  institution_name: null,
  account_type: null,
  classification: balance < 0 ? "liability" : "asset",
  currency,
  balance,
  cat,
  lastSnapshotAt: null,
  series: [],
});

describe("totalsByCurrency", () => {
  const accounts = [
    account("EUR", 5000),
    account("USD", 1000),
    account("BRL", 10000.5),
    account("USD", -300, "credit"),
    account("CAD", 20),
  ];

  it("has one total for each currency, and never adds them together", () => {
    expect(totalsByCurrency(accounts, new Set(), "USD")).toEqual([
      { currency: "USD", net: 700, accounts: 2 },
      { currency: "BRL", net: 10000.5, accounts: 1 },
      { currency: "CAD", net: 20, accounts: 1 },
      { currency: "EUR", net: 5000, accounts: 1 },
    ]);
  });

  it("starts with the one from Settings, if there's an account that has it", () => {
    const order = (user: string) =>
      totalsByCurrency(accounts, new Set(), user).map((c) => c.currency);
    expect(order("EUR")).toEqual(["EUR", "BRL", "CAD", "USD"]);
    expect(order("JPY")).toEqual(["BRL", "CAD", "EUR", "USD"]);
  });

  it("leaves out what's excluded, but not the currency", () => {
    const only = [account("EUR", 5), account("USD", -300, "credit")];
    expect(totalsByCurrency(only, new Set(["credit"]), "EUR")).toEqual([
      { currency: "EUR", net: 5, accounts: 1 },
      { currency: "USD", net: 0, accounts: 1 },
    ]);
  });

  it("is the same as before with one currency", () => {
    const one = accounts.filter((a) => a.currency === "USD");
    const [total, ...others] = totalsByCurrency(one, new Set(), "USD");
    expect(others).toEqual([]);
    expect(total.net).toBe(computeTotals(one, new Set()).net);
  });

  it("has nothing without accounts", () => {
    expect(totalsByCurrency([], new Set(), "USD")).toEqual([]);
  });
});

describe("loadAccounts", () => {
  it("knows the currency of each account", async () => {
    const row = { account_id: "1", name: "Cash", balance: "12.50" };
    const sdk = {
      sql: async () => [
        { ...row, currency: "BRL" },
        { ...row, account_id: "2", currency: null },
      ],
      currency: { getUserCurrency: () => "EUR" },
    } as unknown as PluginSDK;
    const accounts = await loadAccounts(sdk);
    expect(accounts.map((a) => [a.currency, a.balance])).toEqual([
      ["BRL", 12.5],
      ["EUR", 12.5],
    ]);
  });
});

it("gives miles a short name", () => {
  expect(currencyName("EUR")).toBe("EUR");
  expect(currencyName("https://www.example.com/flight-miles")).toBe("flight-miles");
});
