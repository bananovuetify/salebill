/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3012275286")

  // update collection data
  unmarshal({
    "deleteRule": "",
    "updateRule": ""
  }, collection)

  // remove field
  collection.fields.removeById("select_tab_sales")

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3012275286")

  // update collection data
  unmarshal({
    "deleteRule": null,
    "updateRule": null
  }, collection)

  // add field
  collection.fields.addAt(5, new Field({
    "hidden": false,
    "id": "select_tab_sales",
    "maxSelect": 1,
    "name": "tab",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "select",
    "values": [
      "Sale Register",
      "Sale Bill"
    ]
  }))

  return app.save(collection)
})
