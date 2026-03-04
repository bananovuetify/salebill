/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("salesummary");

  collection.fields.add(new Field({
    id: "select_tab_sales",
    name: "tab",
    type: "select",
    required: false,
    maxSelect: 1,
    values: ["Sale Register", "Sale Bill"],
    presentable: false,
    system: false,
    hidden: false
  }));

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("salesummary");
  collection.fields.removeByName("tab");
  return app.save(collection);
});
