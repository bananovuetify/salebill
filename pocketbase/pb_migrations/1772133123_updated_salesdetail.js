/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_2727018957")

  // update collection data
  unmarshal({
    "createRule": null,
    "listRule": null,
    "viewRule": null
  }, collection)

  // update field
  collection.fields.addAt(7, new Field({
    "hidden": false,
    "id": "number2775431546",
    "max": null,
    "min": 0,
    "name": "free_qty",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_2727018957")

  // update collection data
  unmarshal({
    "createRule": "",
    "listRule": "",
    "viewRule": ""
  }, collection)

  // update field
  collection.fields.addAt(7, new Field({
    "hidden": false,
    "id": "number2775431546",
    "max": null,
    "min": 0,
    "name": "free_qty",
    "onlyInt": false,
    "presentable": false,
    "required": true,
    "system": false,
    "type": "number"
  }))

  return app.save(collection)
})
