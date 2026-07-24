const fs = require("fs");
const path = require("path");
const p = path.join(__dirname, "../data/calculations.json");
let data = JSON.parse(fs.readFileSync(p, "utf8"));
data.forEach((c) => {
  if (!c.items || c.items.length === 0) {
    c.items = [
      {
        mineralType: c.mineral,
        mineralLabel: c.mineral,
        quantity: c.quantity || "100",
        quantityUnit: c.quantityUnit || "ton",
        moisture: "12",
        quality: "98",
        marketPrice: "1,500.00",
        contractNumber: "C123",
        date: c.dueDate,
        totalValue: c.totalValue || 0,
        unitPrice: 1500,
        salesValue: c.totalValue ? c.totalValue * 2 : 0,
        rate: 3,
      },
    ];
  }
});
fs.writeFileSync(p, JSON.stringify(data, null, 2));
console.log("Patched calculations.json with items array.");
