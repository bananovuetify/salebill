/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "name": "bill_view",
    "type": "view",
    "system": false,
    "fields": [
      {
        "autogeneratePattern": "",
        "hidden": false,
        "id": "text_bill_view_id",
        "max": 0,
        "min": 0,
        "name": "id",
        "pattern": "",
        "presentable": false,
        "primaryKey": true,
        "required": true,
        "system": false,
        "type": "text"
      },
      {
        "hidden": false,
        "id": "number_bill_thick",
        "max": null,
        "min": null,
        "name": "thick",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "hidden": false,
        "id": "number_bill_length",
        "max": null,
        "min": null,
        "name": "length",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "hidden": false,
        "id": "number_bill_width",
        "max": null,
        "min": null,
        "name": "width",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "hidden": false,
        "id": "number_bill_qty",
        "max": null,
        "min": null,
        "name": "qty",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "hidden": false,
        "id": "number_bill_cft",
        "max": null,
        "min": null,
        "name": "cft",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "hidden": false,
        "id": "number_bill_amount",
        "max": null,
        "min": null,
        "name": "amount",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "autogeneratePattern": "",
        "hidden": false,
        "id": "text_bill_billno",
        "max": 0,
        "min": 0,
        "name": "billno",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "hidden": false,
        "id": "date_bill_billdate",
        "max": "",
        "min": "",
        "name": "billdate",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      },
      {
        "autogeneratePattern": "",
        "hidden": false,
        "id": "text_bill_customer",
        "max": 0,
        "min": 0,
        "name": "customer",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "hidden": false,
        "id": "number_bill_rate",
        "max": null,
        "min": null,
        "name": "rate",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      }
    ],
    "listRule": "",
    "viewRule": "",
    "createRule": null,
    "updateRule": null,
    "deleteRule": null,
    "viewQuery": `
      SELECT
          CAST(ROW_NUMBER() OVER (ORDER BY s.billno) AS TEXT) as id,
          SUM(d.thick) as thick,
          SUM(d.length) as length,
          SUM(d.width) as width,
          SUM(d.qty) as qty,
          SUM(d.cft) as cft,
          SUM(d.amount) as amount,
          s.billno,
          s.billdate,
          s.customer,
          d.rate
      FROM salesdetail d
      INNER JOIN salesummary s ON d.bill_id = s.id
      GROUP BY
          s.billno,
          s.billdate,
          s.customer,
          d.thick,
          d.length,
          d.width,
          d.rate
    `
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("bill_view");
  return app.delete(collection);
});
