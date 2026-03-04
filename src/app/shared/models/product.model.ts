export interface Product {
  id: string;
  name: string;
  stock: number;
  rate: number; // Default sale price
  productgroup?: string;
  barcode?: string;
}
