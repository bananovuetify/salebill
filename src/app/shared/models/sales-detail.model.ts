export interface SalesDetail {
  id?: string;
  bill_id: string; // References salesummary.id
  product_id: string;
  product_name: string;
  stock: number;
  rate: number;
  qty: number;
  length?: number;
  width?: number;
  thick?: number;
  cft?: number;
  free_qty: number;
  amount: number;
}
