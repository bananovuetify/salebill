/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const products = app.findCollectionByNameOrId("products");
  products.listRule = "";
  products.viewRule = "";
  products.createRule = "";
  products.updateRule = "";
  products.deleteRule = "";
  app.save(products);

  const salesummary = app.findCollectionByNameOrId("salesummary");
  salesummary.listRule = "";
  salesummary.viewRule = "";
  salesummary.createRule = "";
  salesummary.updateRule = null;
  salesummary.deleteRule = null;
  app.save(salesummary);

  const salesdetail = app.findCollectionByNameOrId("salesdetail");
  salesdetail.listRule = "";
  salesdetail.viewRule = "";
  salesdetail.createRule = "";
  salesdetail.updateRule = null;
  salesdetail.deleteRule = null;
  app.save(salesdetail);
}, (app) => {
  const names = ["salesdetail", "salesummary", "products"];
  for (const name of names) {
    const col = app.findCollectionByNameOrId(name);
    col.listRule = null;
    col.viewRule = null;
    col.createRule = null;
    col.updateRule = null;
    col.deleteRule = null;
    app.save(col);
  }
});
