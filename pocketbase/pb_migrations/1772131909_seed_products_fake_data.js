/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const productsCollection = app.findCollectionByNameOrId("products");

  const seedProducts = [
    { name: "Paracetamol 500mg", stock: 320, rate: 1.2 },
    { name: "Amoxicillin 250mg", stock: 180, rate: 3.5 },
    { name: "Vitamin C 1000mg", stock: 240, rate: 2.1 },
    { name: "Ibuprofen 400mg", stock: 205, rate: 1.8 },
    { name: "Cough Syrup 100ml", stock: 90, rate: 4.75 },
    { name: "Bandage Roll", stock: 150, rate: 0.95 },
    { name: "Hand Sanitizer 200ml", stock: 130, rate: 2.9 },
    { name: "Thermometer Digital", stock: 45, rate: 8.5 }
  ];

  for (const item of seedProducts) {
    const escapedName = item.name.replace(/'/g, "''");

    try {
      app.findFirstRecordByFilter("products", `name = '${escapedName}'`);
      continue;
    } catch (_) {
      const record = new Record(productsCollection, {
        name: item.name,
        stock: item.stock,
        rate: item.rate
      });
      app.save(record);
    }
  }
}, (app) => {
  const productNames = [
    "Paracetamol 500mg",
    "Amoxicillin 250mg",
    "Vitamin C 1000mg",
    "Ibuprofen 400mg",
    "Cough Syrup 100ml",
    "Bandage Roll",
    "Hand Sanitizer 200ml",
    "Thermometer Digital"
  ];

  for (const name of productNames) {
    const escapedName = name.replace(/'/g, "''");
    try {
      const record = app.findFirstRecordByFilter("products", `name = '${escapedName}'`);
      app.delete(record);
    } catch (_) {
      // ignore if record doesn't exist
    }
  }
});
