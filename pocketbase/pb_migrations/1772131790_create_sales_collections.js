/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const products = new Collection({
    name: "products",
    type: "base",
    fields: [
      {
        name: "name",
        type: "text",
        required: true,
        max: 150,
      },
      {
        name: "stock",
        type: "number",
        required: true,
        min: 0,
      },
      {
        name: "rate",
        type: "number",
        required: true,
        min: 0,
      },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_products_name ON products (name)",
    ],
  });
  app.save(products);

  const salesummary = new Collection({
    name: "salesummary",
    type: "base",
    fields: [
      {
        name: "billno",
        type: "text",
        required: true,
        max: 20,
      },
      {
        name: "billdate",
        type: "date",
        required: true,
      },
      {
        name: "customer",
        type: "text",
        required: true,
        max: 150,
      },
      {
        name: "total",
        type: "number",
        required: true,
        min: 0,
      },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_salesummary_billno ON salesummary (billno)",
    ],
  });
  app.save(salesummary);

  const productsCollection = app.findCollectionByNameOrId("products");
  const summaryCollection = app.findCollectionByNameOrId("salesummary");

  const salesdetail = new Collection({
    name: "salesdetail",
    type: "base",
    fields: [
      {
        name: "bill_id",
        type: "relation",
        required: true,
        collectionId: summaryCollection.id,
        minSelect: 1,
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: "product_id",
        type: "relation",
        required: true,
        collectionId: productsCollection.id,
        minSelect: 1,
        maxSelect: 1,
      },
      {
        name: "product_name",
        type: "text",
        required: true,
        max: 150,
      },
      {
        name: "stock",
        type: "number",
        required: true,
        min: 0,
      },
      {
        name: "rate",
        type: "number",
        required: true,
        min: 0,
      },
      {
        name: "qty",
        type: "number",
        required: true,
        min: 0,
      },
      {
        name: "free_qty",
        type: "number",
        required: true,
        min: 0,
      },
      {
        name: "amount",
        type: "number",
        required: true,
        min: 0,
      },
    ],
  });
  app.save(salesdetail);
}, (app) => {
  const names = ["salesdetail", "salesummary", "products"];
  for (const name of names) {
    try {
      const collection = app.findCollectionByNameOrId(name);
      app.delete(collection);
    } catch (_) {
      // ignore missing collection on rollback
    }
  }
})
