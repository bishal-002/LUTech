
const parseMoneyToPoisha = (value) => {
  const input = String(value ?? "").trim();

  // Accept ordinary decimal currency values with up to 2 decimal places.
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(input)) {
    throw new Error("Invalid monetary amount.");
  }

  const [whole, fraction = ""] = input.split(".");
  const poisha = Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(poisha)) {
    throw new Error("Monetary amount is outside the supported range.");
  }

  return poisha;
};

const poishaToMoney = (poisha) => {
  if (!Number.isSafeInteger(poisha)) {
    throw new Error("Invalid poisha value.");
  }

  return poisha / 100;
};

const addMoney = (first, second) => {
  return poishaToMoney(
    parseMoneyToPoisha(first) + parseMoneyToPoisha(second)
  );
};

const subtractMoney = (first, second) => {
  return poishaToMoney(
    parseMoneyToPoisha(first) - parseMoneyToPoisha(second)
  );
};

module.exports = {
  parseMoneyToPoisha,
  poishaToMoney,
  addMoney,
  subtractMoney,
};
