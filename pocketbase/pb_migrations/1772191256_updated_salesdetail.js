/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_2727018957")

  // add field
  collection.fields.addAt(9, new Field({
    "hidden": false,
    "id": "number25009842",
    "max": null,
    "min": null,
    "name": "length",
    "onlyInt": false,
    "presentable": false,
    "required": true,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(10, new Field({
    "hidden": false,
    "id": "number3881049829",
    "max": null,
    "min": null,
    "name": "thick",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(11, new Field({
    "hidden": false,
    "id": "number2350531887",
    "max": null,
    "min": null,
    "name": "width",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  // add field
  collection.fields.addAt(12, new Field({
    "hidden": false,
    "id": "number3508524399",
    "max": null,
    "min": null,
    "name": "cft",
    "onlyInt": false,
    "presentable": false,
    "required": false,
    "system": false,
    "type": "number"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_2727018957")

  // remove field
  collection.fields.removeById("number25009842")

  // remove field
  collection.fields.removeById("number3881049829")

  // remove field
  collection.fields.removeById("number2350531887")

  // remove field
  collection.fields.removeById("number3508524399")

  return app.save(collection)
})
