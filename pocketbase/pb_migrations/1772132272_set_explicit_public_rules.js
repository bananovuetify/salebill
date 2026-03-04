/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const allowAll = "@request.auth.id != '' || @request.auth.id = ''";

  const products = app.findCollectionByNameOrId("products");
  products.listRule = allowAll;
  products.viewRule = allowAll;
  products.createRule = allowAll;
  products.updateRule = allowAll;
  products.deleteRule = allowAll;
  app.save(products);

  const salesummary = app.findCollectionByNameOrId("salesummary");
  salesummary.listRule = allowAll;
  salesummary.viewRule = allowAll;
  salesummary.createRule = allowAll;
  app.save(salesummary);

  const salesdetail = app.findCollectionByNameOrId("salesdetail");
  salesdetail.listRule = allowAll;
  salesdetail.viewRule = allowAll;
  salesdetail.createRule = allowAll;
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
