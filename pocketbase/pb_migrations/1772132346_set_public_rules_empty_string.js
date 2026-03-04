/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const names = ["products", "salesummary", "salesdetail"];
  for (const name of names) {
    const col = app.findCollectionByNameOrId(name);
    col.listRule = "";
    col.viewRule = "";
    col.createRule = "";
    app.save(col);
  }
}, (app) => {
  const names = ["products", "salesummary", "salesdetail"];
  for (const name of names) {
    const col = app.findCollectionByNameOrId(name);
    col.listRule = null;
    col.viewRule = null;
    col.createRule = null;
    app.save(col);
  }
});
