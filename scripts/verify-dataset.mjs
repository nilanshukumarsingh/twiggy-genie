import fs from "node:fs";
import path from "node:path";

const rawDir = path.resolve("data/raw");
const rJ = JSON.parse(fs.readFileSync(path.join(rawDir, "restaurants.json"), "utf8"));
const dJ = JSON.parse(fs.readFileSync(path.join(rawDir, "dishes.json"), "utf8"));
const intents = JSON.parse(fs.readFileSync(path.join(rawDir, "intents.json"), "utf8"));

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (c === "," && !inQ) {
      out.push(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

const rLines = fs.readFileSync(path.join(rawDir, "restaurants.csv"), "utf8").trim().split(/\r?\n/);
const rH = parseCsvLine(rLines[0]);
let rDiff = 0;
for (let i = 1; i < rLines.length; i++) {
  const vals = parseCsvLine(rLines[i]);
  const row = Object.fromEntries(rH.map((h, idx) => [h, vals[idx]]));
  const j = rJ[i - 1];
  if (
    row.id !== j.id ||
    row.name !== j.name ||
    row.city !== j.city ||
    row.description !== j.description ||
    String(j.is_open).toLowerCase() !== row.is_open.toLowerCase()
  ) {
    rDiff++;
  }
}

const dLines = fs.readFileSync(path.join(rawDir, "dishes.csv"), "utf8").trim().split(/\r?\n/);
const dH = parseCsvLine(dLines[0]);
let dDiff = 0;
for (let i = 1; i < dLines.length; i++) {
  const vals = parseCsvLine(dLines[i]);
  const row = Object.fromEntries(dH.map((h, idx) => [h, vals[idx]]));
  const j = dJ[i - 1];
  const csvAll = row.allergens ? row.allergens.split(";").sort().join(",") : "";
  const jAll = [...j.allergens].sort().join(",");
  if (
    row.id !== j.id ||
    row.restaurant_id !== j.restaurant_id ||
    row.name !== j.name ||
    Number(row.price) !== j.price ||
    csvAll !== jAll
  ) {
    dDiff++;
  }
}

console.log(
  JSON.stringify(
    {
      restaurants: rJ.length,
      dishes: dJ.length,
      intents: intents.length,
      restaurantCsvDiffs: rDiff,
      dishCsvDiffs: dDiff,
    },
    null,
    2
  )
);

if (rDiff > 0 || dDiff > 0) process.exit(1);
